/** Helpers for acting on several links at once (pure, unit-tested). */
import type { Link } from '@/api/types';

function cell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * The links as CSV, with the column names other shorteners use, so the file
 * can be imported back (ToloLink's own import reads them too).
 */
export function linksToCsv(links: Link[]): string {
  const header = ['title', 'link', 'long_url', 'tags', 'created_at', 'archived'];
  const rows = links.map((l) =>
    [
      l.title ?? '',
      l.short_url,
      l.long_url,
      l.tags.join(';'),
      l.created_at ?? '',
      l.archived ? 'true' : 'false',
    ].map(cell),
  );
  return [header, ...rows].map((r) => r.join(',')).join('\r\n') + '\r\n';
}

/** The link's tags with `tag` added, or null when it already has it or is full (20). */
export function addTag(tags: string[], tag: string): string[] | null {
  const t = tag.trim().slice(0, 50);
  if (!t || tags.includes(t) || tags.length >= 20) return null;
  return [...tags, t];
}
