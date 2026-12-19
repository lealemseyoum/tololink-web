/**
 * Links from another shortener's CSV export (pure, unit-tested).
 *
 * Exports differ in their column names, so columns are found by name, case and
 * spacing ignored: the long URL ("long_url", "Long URL", "destination", "url",
 * "original url"), the short link ("link", "short link", "short_url", "bitlink")
 * whose path becomes the back-half, or the back-half itself ("back_half", "alias", "slug"), "title", "tags", "external_id", "ios_destination"
 * and "android_destination", any UTM field ("utm_source"), and "param:<name>" for custom parameters.
 */
import type { BulkItem, Link, LinkIn } from '@/api/types';

import { normalizeDestination, UTM_FIELDS, type UtmField } from './form';

/** Parse CSV text (RFC 4180: quoted fields, doubled quotes, CRLF or LF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

const norm = (h: string) =>
  h
    .toLowerCase()
    .replace(/[\s_-]+/g, ' ')
    .trim();

const COLUMNS = {
  destination: ['long url', 'destination', 'destination url', 'original url', 'url', 'long link'],
  short: ['link', 'short link', 'short url', 'bitlink', 'custom link', 'shortlink'],
  backHalf: ['back half', 'custom back half', 'alias', 'slug', 'short code'],
  title: ['title', 'name'],
  tags: ['tags', 'tag'],
  externalId: ['external id', 'reference', 'recipient', 'customer id'],
  ios: ['ios destination', 'ios url', 'ios'],
  android: ['android destination', 'android url', 'android'],
} as const;

type Column = keyof typeof COLUMNS;

export interface ImportRow {
  /** 1-based line in the file (the header is line 1). */
  line: number;
  destination: string;
  title: string;
  backHalf: string;
  tags: string[];
  /** The customer's own reference, such as a recipient or order number. */
  externalId: string;
  ios: string;
  android: string;
  utm: Partial<Record<UtmField, string>>;
  params: Record<string, string>;
}

export interface ParsedImport {
  rows: ImportRow[];
  /** Lines that can't be imported: no long URL, or a back-half that is too long. */
  skipped: { line: number; reason: string }[];
  /** Columns of the file nothing is read from, as the file names them. */
  unused: string[];
  /** Set when the file has no long-URL column at all. */
  error: string | null;
}

/** The back-half of a short link ("https://bit.ly/meskel-sale" → "meskel-sale"). */
export function backHalfOf(shortLink: string): string {
  const v = shortLink.trim().replace(/^[a-z]+:\/\//i, '');
  const slash = v.indexOf('/');
  if (slash < 0) return '';
  const path = v
    .slice(slash + 1)
    .split(/[?#]/)[0]!
    .replace(/\/+$/, '');
  return /^[A-Za-z0-9_-]{1,64}$/.test(path) ? path : '';
}

function splitTags(value: string): string[] {
  const parts = value
    .split(/[;|,]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => t.slice(0, 50));
  return [...new Set(parts)].slice(0, 20);
}

export function readImport(text: string): ParsedImport {
  const [header, ...lines] = parseCsv(text);
  if (!header) return { rows: [], skipped: [], unused: [], error: 'The file is empty.' };
  const names = header.map(norm);
  const index = {} as Record<Column, number>;
  for (const col of Object.keys(COLUMNS) as Column[]) {
    index[col] =
      (COLUMNS[col] as readonly string[])
        .map((alias) => names.indexOf(alias))
        .find((i) => i >= 0) ?? -1;
  }
  if (index.destination < 0) {
    return {
      rows: [],
      skipped: [],
      unused: [],
      error: 'No long URL column found. The first line needs a column such as "long_url".',
    };
  }
  // Parameter names keep their case and their "_".
  const raw = header.map((h) => h.trim());
  const utmColumn = (f: UtmField) =>
    raw.findIndex((h) => h.toLowerCase().replace(/[\s-]+/g, '_') === `utm_${f}`);
  const utmColumns = UTM_FIELDS.map((f) => [f, utmColumn(f)] as const).filter(([, i]) => i >= 0);
  const paramColumns = raw
    .map((h, i) => [/^param:\s*(\S+)$/i.exec(h)?.[1] ?? '', i] as const)
    .filter(([name]) => name);
  const used = new Set([
    ...Object.values(index),
    ...utmColumns.map(([, i]) => i),
    ...paramColumns.map(([, i]) => i),
  ]);
  const unused = raw.filter((h, i) => h && !used.has(i));
  const rows: ImportRow[] = [];
  const skipped: ParsedImport['skipped'] = [];
  lines.forEach((cells, i) => {
    const line = i + 2;
    const cell = (col: Column) => (index[col] >= 0 ? (cells[index[col]] ?? '').trim() : '');
    const filled = <K extends string>(columns: readonly (readonly [K, number])[]) =>
      Object.fromEntries(
        columns.map(([k, at]) => [k, (cells[at] ?? '').trim()]).filter(([, v]) => v),
      );
    const destination = cell('destination');
    if (!destination) {
      skipped.push({ line, reason: 'No long URL' });
      return;
    }
    // As written, so one that can't be used is reported and not replaced.
    const backHalf = cell('backHalf') || backHalfOf(cell('short'));
    if (backHalf.length > 64) {
      skipped.push({ line, reason: 'The back-half is longer than 64 characters' });
      return;
    }
    rows.push({
      line,
      destination,
      title: cell('title').slice(0, 255),
      backHalf,
      tags: splitTags(cell('tags')),
      externalId: cell('externalId').slice(0, 100),
      ios: cell('ios'),
      android: cell('android'),
      utm: filled(utmColumns),
      params: filled(paramColumns),
    });
  });
  return { rows, skipped, unused, error: null };
}

/** The create body for one row; the back-half only when kept. */
export function importBody(row: ImportRow, keepBackHalf: boolean): LinkIn {
  const body: LinkIn = { destination: normalizeDestination(row.destination) };
  if (row.title) body.title = row.title;
  if (row.tags.length) body.tags = row.tags;
  if (row.externalId) body.external_id = row.externalId;
  if (row.ios) body.ios_destination = normalizeDestination(row.ios);
  if (row.android) body.android_destination = normalizeDestination(row.android);
  if (Object.keys(row.utm).length) body.utm = row.utm;
  if (Object.keys(row.params).length) body.params = row.params;
  if (keepBackHalf && row.backHalf) body.back_half = row.backHalf;
  return body;
}

export interface ImportResult {
  created: number;
  /** The links made, with the line each came from. */
  links: { line: number; link: Link }[];
  /** Rows created with a new back-half because theirs was taken. */
  renamed: { line: number; backHalf: string }[];
  failed: { line: number; reason: string }[];
  /** Set when the import stopped early (plan limit, rate limit, no answer); the rest were not tried. */
  stopped: string | null;
}

/** Rows per request: small enough for a moving progress bar and the API's 1 MB body limit. */
export const IMPORT_BATCH = 100;

const isLimit = (item: BulkItem) => item.error?.error === 'limit_reached' || item.status === 429;

/**
 * Create the rows in batches. Taken back-halves are tried again with generated
 * ones; a plan or rate limit stops the run, since every later row would fail too.
 */
export async function runImport(
  rows: ImportRow[],
  keepBackHalf: boolean,
  createMany: (bodies: LinkIn[]) => Promise<BulkItem[]>,
  onProgress: (done: number) => void = () => {},
): Promise<ImportResult> {
  const result: ImportResult = { created: 0, links: [], renamed: [], failed: [], stopped: null };
  for (let start = 0; start < rows.length && !result.stopped; start += IMPORT_BATCH) {
    let batch = rows.slice(start, start + IMPORT_BATCH);
    const settle = (row: ImportRow, item: BulkItem | undefined) => {
      if (item?.link) {
        result.links.push({ line: row.line, link: item.link });
        return true;
      }
      if (item && isLimit(item)) result.stopped = item.error?.message ?? 'Limit reached';
      result.failed.push({ line: row.line, reason: item?.error?.message ?? 'No result' });
      return false;
    };
    try {
      const items = await createMany(batch.map((r) => importBody(r, keepBackHalf)));
      const taken = batch.filter((r, i) => {
        if (keepBackHalf && r.backHalf && items[i]?.status === 409) return true;
        settle(r, items[i]);
        return false;
      });
      batch = taken;
      if (taken.length) {
        const again = await createMany(taken.map((r) => importBody(r, false)));
        taken.forEach((r, i) => {
          if (settle(r, again[i])) result.renamed.push({ line: r.line, backHalf: r.backHalf });
        });
      }
    } catch (err) {
      // The whole request failed. Without an answer some of its links may exist all the same.
      const e = err as { status?: number; message?: string };
      result.stopped = e.message ?? String(err);
      const reason = e.status
        ? 'Not imported: stopped'
        : 'No answer from the server: check Links before importing this line again';
      result.failed.push(...batch.map((r) => ({ line: r.line, reason })));
    }
    const done = Math.min(start + IMPORT_BATCH, rows.length);
    if (result.stopped) {
      const reason = 'Not imported: stopped';
      result.failed.push(...rows.slice(done).map((r) => ({ line: r.line, reason })));
    }
    onProgress(done);
  }
  const byLine = (a: { line: number }, b: { line: number }) => a.line - b.line;
  result.links.sort(byLine);
  result.failed.sort(byLine);
  result.created = result.links.length;
  return result;
}

/** A CSV cell; text that a spreadsheet would run as a formula gets a leading apostrophe. */
function csvCell(value: string | number | null): string {
  let v = String(value ?? '');
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

/** What happened to every row, with the new short links, as a CSV file's text. */
export function resultsCsv(rows: ImportRow[], result: ImportResult): string {
  const links = new Map(result.links.map((x) => [x.line, x.link]));
  const reasons = new Map(result.failed.map((x) => [x.line, x.reason]));
  const lines = rows.map((r) => {
    const link = links.get(r.line);
    const status = link ? 'created' : (reasons.get(r.line) ?? '');
    return [r.line, r.destination, link?.short_url ?? '', r.title, r.externalId, status];
  });
  const header = ['line', 'long_url', 'short_url', 'title', 'external_id', 'result'];
  // The byte order mark makes Excel read Amharic as UTF-8.
  return '\uFEFF' + [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
