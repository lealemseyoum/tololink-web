/**
 * Links from another shortener's CSV export (pure, unit-tested).
 *
 * Exports differ in their column names, so columns are found by name, case and
 * spacing ignored: the long URL ("long_url", "Long URL", "destination", "url",
 * "original url"), the short link ("link", "short link", "short_url", "bitlink")
 * whose path becomes the back-half, "title" and "tags".
 */
import type { LinkIn } from '@/api/types';

import { normalizeDestination } from './form';

/** Parse CSV text (RFC 4180: quoted fields, doubled quotes, CRLF or LF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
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
  title: ['title', 'name'],
  tags: ['tags', 'tag'],
} as const;

type Column = keyof typeof COLUMNS;

export interface ImportRow {
  /** 1-based line in the file (the header is line 1). */
  line: number;
  destination: string;
  title: string;
  backHalf: string;
  tags: string[];
}

export interface ParsedImport {
  rows: ImportRow[];
  /** Lines without a usable long URL. */
  skipped: { line: number; reason: string }[];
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
  if (!header) return { rows: [], skipped: [], error: 'The file is empty.' };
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
      error: 'No long URL column found. The first line needs a column such as "long_url".',
    };
  }
  const rows: ImportRow[] = [];
  const skipped: ParsedImport['skipped'] = [];
  lines.forEach((cells, i) => {
    const line = i + 2;
    const cell = (col: Column) => (index[col] >= 0 ? (cells[index[col]] ?? '').trim() : '');
    const destination = cell('destination');
    if (!destination) {
      skipped.push({ line, reason: 'No long URL' });
      return;
    }
    rows.push({
      line,
      destination,
      title: cell('title').slice(0, 255),
      backHalf: backHalfOf(cell('short')),
      tags: splitTags(cell('tags')),
    });
  });
  return { rows, skipped, error: null };
}

/** The create body for one row; the back-half only when kept. */
export function importBody(row: ImportRow, keepBackHalf: boolean): LinkIn {
  const body: LinkIn = { destination: normalizeDestination(row.destination) };
  if (row.title) body.title = row.title;
  if (row.tags.length) body.tags = row.tags;
  if (keepBackHalf && row.backHalf) body.back_half = row.backHalf;
  return body;
}

export interface ImportResult {
  created: number;
  /** Rows created with a new back-half because theirs was taken. */
  renamed: { line: number; backHalf: string }[];
  failed: { line: number; reason: string }[];
  /** Set when the import stopped early (plan limit or rate limit); the rest were not tried. */
  stopped: string | null;
}

interface ErrorLike {
  status?: number;
  code?: string;
  message?: string;
}

/**
 * Create the rows one by one. A taken back-half is retried with a generated
 * one; a plan or rate limit stops the run, since every later row would fail too.
 */
export async function runImport(
  rows: ImportRow[],
  keepBackHalf: boolean,
  create: (body: LinkIn) => Promise<unknown>,
  onProgress: (done: number) => void = () => {},
): Promise<ImportResult> {
  const result: ImportResult = { created: 0, renamed: [], failed: [], stopped: null };
  for (const [i, row] of rows.entries()) {
    try {
      try {
        await create(importBody(row, keepBackHalf));
      } catch (err) {
        if ((err as ErrorLike).status !== 409 || !keepBackHalf || !row.backHalf) throw err;
        await create(importBody(row, false));
        result.renamed.push({ line: row.line, backHalf: row.backHalf });
      }
      result.created++;
    } catch (err) {
      const e = err as ErrorLike;
      if (e.code === 'limit_reached' || e.status === 429) {
        result.stopped = e.message ?? 'Limit reached';
        result.failed.push(
          ...rows.slice(i).map((r) => ({ line: r.line, reason: 'Not imported: stopped' })),
        );
        break;
      }
      result.failed.push({ line: row.line, reason: e.message ?? String(err) });
    }
    onProgress(i + 1);
  }
  return result;
}
