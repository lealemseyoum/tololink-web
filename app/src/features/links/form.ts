/** The link form's state and its conversion to API bodies (pure, unit-tested). */
import type { Link, LinkIn, LinkPatch } from '@/api/types';
import { isoToLocalInput, localInputToIso } from '@/shared/format';

/** The UTM fields nearly every link uses, and the other ones Google Analytics knows. */
export const BASIC_UTM = ['source', 'medium', 'campaign', 'term', 'content'] as const;
export const MORE_UTM = ['id', 'source_platform', 'creative_format', 'marketing_tactic'] as const;
export const UTM_FIELDS = [...BASIC_UTM, ...MORE_UTM] as const;
export type UtmField = (typeof UTM_FIELDS)[number];
export type UtmValues = Record<UtmField, string>;

/** A custom parameter being edited. Without a value it is only counted when a visit brings it. */
export interface ParamRow {
  name: string;
  value: string;
}
export const MAX_PARAMS = 10;

export interface LinkForm {
  destination: string;
  title: string;
  backHalf: string;
  tags: string[];
  utm: UtmValues;
  params: ParamRow[];
  utmTemplateId: string | null;
  /** `<input type="datetime-local">` value, local time; `''` for no expiry. */
  expiresAt: string;
  /** Where iPhone/iPad and Android visitors go instead; `''` for the destination itself. */
  iosDestination: string;
  androidDestination: string;
  /** Add the visit's query parameters to the destination. */
  forwardQuery: boolean;
}

/** Add `https://` when the user typed a bare host such as `example.com/page`. */
export function normalizeDestination(value: string): string {
  const v = value.trim();
  return v && !/^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? `https://${v}` : v;
}

const emptyUtm = () => Object.fromEntries(UTM_FIELDS.map((f) => [f, ''])) as UtmValues;

const paramRows = (params: Record<string, string | null>): ParamRow[] =>
  Object.entries(params).map(([name, value]) => ({ name, value: value ?? '' }));

/** The API's form of the rows (rows without a name are left out). */
export function paramsBody(rows: ParamRow[]): Record<string, string | null> {
  const named = rows.filter((r) => r.name.trim());
  return Object.fromEntries(named.map((r) => [r.name.trim(), r.value.trim() || null]));
}

/** What is wrong with the name of row `i`, if anything (the server's rules). */
export function paramProblem(rows: ParamRow[], i: number): string {
  const row = rows[i]!;
  const name = row.name.trim();
  if (!name) return row.value.trim() ? 'Give every parameter a name.' : '';
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.[\]-]{0,63}$/.test(name)) {
    return `"${name}": use letters, digits, "_", "-", "." or brackets.`;
  }
  const key = name.toLowerCase();
  if ((UTM_FIELDS as readonly string[]).some((f) => key === `utm_${f}`)) {
    return `${key} has its own field above.`;
  }
  const first = rows.findIndex((r) => r.name.trim().toLowerCase() === key);
  return first < i ? `"${name}" is there twice.` : '';
}

export function emptyForm(): LinkForm {
  return {
    destination: '',
    title: '',
    backHalf: '',
    tags: [],
    utm: emptyUtm(),
    params: [],
    utmTemplateId: null,
    expiresAt: '',
    iosDestination: '',
    androidDestination: '',
    forwardQuery: false,
  };
}

export function formFromLink(link: Link): LinkForm {
  const utm = emptyUtm();
  for (const f of UTM_FIELDS) utm[f] = link.utm[f] ?? '';
  return {
    destination: link.destination,
    title: link.title ?? '',
    backHalf: link.back_half,
    tags: [...link.tags],
    utm,
    params: paramRows(link.params),
    utmTemplateId: null,
    expiresAt: isoToLocalInput(link.expires_at),
    iosDestination: link.ios_destination ?? '',
    androidDestination: link.android_destination ?? '',
    forwardQuery: link.forward_query,
  };
}

export function utmBody(utm: UtmValues) {
  const out: Partial<Record<UtmField, string | null>> = {};
  for (const f of UTM_FIELDS) out[f] = utm[f].trim() || null;
  return out;
}

const hasUtm = (utm: UtmValues) => UTM_FIELDS.some((f) => utm[f].trim() !== '');

/** Body of `POST /links`: empty optional fields are left out. */
export function toCreateBody(form: LinkForm): LinkIn {
  const body: LinkIn = { destination: normalizeDestination(form.destination) };
  if (form.title.trim()) body.title = form.title.trim();
  if (form.backHalf.trim()) body.back_half = form.backHalf.trim();
  if (form.tags.length) body.tags = form.tags;
  if (hasUtm(form.utm)) body.utm = utmBody(form.utm);
  const params = paramsBody(form.params);
  if (Object.keys(params).length) body.params = params;
  if (form.utmTemplateId) body.utm_template_id = form.utmTemplateId;
  const expires = localInputToIso(form.expiresAt);
  if (expires) body.expires_at = expires;
  const ios = normalizeDestination(form.iosDestination);
  if (ios) body.ios_destination = ios;
  const android = normalizeDestination(form.androidDestination);
  if (android) body.android_destination = android;
  if (form.forwardQuery) body.forward_query = true;
  return body;
}

/**
 * Body of `PATCH /links/{id}`: only what changed (the backend treats a sent
 * `null` as "clear"). The back-half never changes.
 */
export function toPatch(form: LinkForm, original: Link): LinkPatch {
  const before = formFromLink(original);
  const patch: LinkPatch = {};
  const destination = normalizeDestination(form.destination);
  if (destination !== before.destination) patch.destination = destination;
  if (form.title.trim() !== before.title) patch.title = form.title.trim() || null;
  if (form.tags.join('\u0000') !== before.tags.join('\u0000')) patch.tags = form.tags;
  if (UTM_FIELDS.some((f) => form.utm[f].trim() !== before.utm[f])) patch.utm = utmBody(form.utm);
  const params = paramsBody(form.params);
  const sorted = (p: Record<string, string | null>) => JSON.stringify(Object.entries(p).sort());
  if (sorted(params) !== sorted(paramsBody(before.params))) patch.params = params;
  if (form.utmTemplateId) patch.utm_template_id = form.utmTemplateId;
  if (form.expiresAt !== before.expiresAt) patch.expires_at = localInputToIso(form.expiresAt);
  const ios = normalizeDestination(form.iosDestination);
  if (ios !== before.iosDestination) patch.ios_destination = ios || null;
  const android = normalizeDestination(form.androidDestination);
  if (android !== before.androidDestination) patch.android_destination = android || null;
  if (form.forwardQuery !== before.forwardQuery) patch.forward_query = form.forwardQuery;
  return patch;
}

/** Whether a link no longer redirects because its expiry passed. */
export function isExpired(link: Link, now = new Date()): boolean {
  return !!link.expires_at && new Date(link.expires_at) <= now;
}
