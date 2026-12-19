/** Display labels of breakdown rows, shared by the Analytics and link details pages. */
import { countryName, type BreakdownRow } from './rows';

/** The nine UTM fields as report sections, in the order they are shown. */
export const UTM_SECTIONS = [
  { key: 'source', title: 'Sources' },
  { key: 'medium', title: 'Mediums' },
  { key: 'campaign', title: 'Campaigns' },
  { key: 'term', title: 'Terms' },
  { key: 'content', title: 'Content' },
  { key: 'id', title: 'Campaign ids' },
  { key: 'source_platform', title: 'Source platforms' },
  { key: 'creative_format', title: 'Creative formats' },
  { key: 'marketing_tactic', title: 'Marketing tactics' },
];

/** The first five always, the others only once something was tagged with them. */
export const shownUtm = (rowsOf: (key: string) => BreakdownRow[]) =>
  UTM_SECTIONS.filter((s, i) => i < 5 || rowsOf(s.key).some((r) => r.value !== null));

export function paramLabel(row: BreakdownRow): string {
  return `${row.name ?? ''} = ${String(row.value)}`;
}

export function referrerLabel(row: BreakdownRow): string {
  return row.value === null ? 'Direct or unknown' : String(row.value);
}

/** A page view's `utm_source`; a page's own QR code carries `qr` (tololink ADR 0015). */
export function sourceLabel(row: BreakdownRow): string {
  if (row.value === null) return 'No source tag';
  return row.value === 'qr' ? 'QR code' : String(row.value);
}

export function deviceLabel(row: BreakdownRow): string {
  const v = row.value === null ? 'Unknown' : String(row.value);
  return v.charAt(0).toUpperCase() + v.slice(1);
}

const DESTINATIONS: Record<string, string> = {
  default: 'Destination URL',
  ios: 'iPhone and iPad destination',
  android: 'Android destination',
};

/** Which of a link's destinations visitors were sent to. */
export function destinationLabel(row: BreakdownRow): string {
  return DESTINATIONS[String(row.value)] ?? 'Unknown';
}

export function placeLabel(row: BreakdownRow): string {
  const name = row.value === null ? 'Unknown' : String(row.value);
  const parts = [name, row.region, row.country ? countryName(row.country) : null].filter(Boolean);
  return [...new Set(parts)].join(', ');
}
