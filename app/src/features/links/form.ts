/** The link form's state and its conversion to API bodies (pure, unit-tested). */
import type { Link, LinkIn, LinkPatch } from '@/api/types';
import { isoToLocalInput, localInputToIso } from '@/shared/format';

export const UTM_FIELDS = ['source', 'medium', 'campaign', 'term', 'content'] as const;
export type UtmField = (typeof UTM_FIELDS)[number];
export type UtmValues = Record<UtmField, string>;

export interface LinkForm {
  destination: string;
  title: string;
  backHalf: string;
  tags: string[];
  utm: UtmValues;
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

const emptyUtm = (): UtmValues => ({ source: '', medium: '', campaign: '', term: '', content: '' });

export function emptyForm(): LinkForm {
  return {
    destination: '',
    title: '',
    backHalf: '',
    tags: [],
    utm: emptyUtm(),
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
    utmTemplateId: null,
    expiresAt: isoToLocalInput(link.expires_at),
    iosDestination: link.ios_destination ?? '',
    androidDestination: link.android_destination ?? '',
    forwardQuery: link.forward_query,
  };
}

function utmBody(utm: UtmValues) {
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
