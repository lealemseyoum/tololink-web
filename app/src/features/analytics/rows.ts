/** Typed views of a report's sections, and display helpers (pure, unit-tested). */
import type { Report } from '@/api/types';

export interface Counts {
  clicks: number;
  scans: number;
  total: number;
  unique_visitors: number;
}

/** A breakdown row. `value` null = unknown or not set (for referrers: direct or hidden). */
export interface BreakdownRow extends Counts {
  value: string | number | null;
  short_url?: string;
  title?: string | null;
  deleted?: boolean;
  country?: string | null;
  region?: string | null;
  /** Custom parameter rows: the parameter's name. */
  name?: string;
}

export interface TrendPoint extends Counts {
  /** Bucket start, local time with offset. */
  start: string;
}

/** One line of a trend chart: a numeric field of every point. */
export interface TrendSeries {
  key: string;
  label: string;
  color: string;
}

// Categorical slots 1 and 2 of the validated reference palette (blue, orange).
export const ENGAGEMENT_SERIES: TrendSeries[] = [
  { key: 'clicks', label: 'Clicks', color: '#2a78d6' },
  { key: 'scans', label: 'QR scans', color: '#eb6834' },
];

export function rows(report: Report | undefined, section: string): BreakdownRow[] {
  return (report?.sections?.[section] as BreakdownRow[] | undefined) ?? [];
}

export function trend(report: Report | undefined): TrendPoint[] {
  return (report?.sections?.trend as TrendPoint[] | undefined) ?? [];
}

let regionNames: Intl.DisplayNames | null = null;
let languageNames: Intl.DisplayNames | null = null;

/** `ET` → `Ethiopia` (the code itself when the browser does not know it). */
export function countryName(code: string | null | undefined): string {
  if (!code) return 'Unknown';
  try {
    regionNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/** `am` → `Amharic`. */
export function languageName(code: string | null | undefined): string {
  if (!code) return 'Unknown';
  try {
    languageNames ??= new Intl.DisplayNames(['en'], { type: 'language' });
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

const number = new Intl.NumberFormat('en');
export const formatCount = (n: number) => number.format(n);

/** `12.5` → `+12.5%`; null (no previous data) → `''`. */
export function formatChange(pct: number | null | undefined): string {
  if (pct === null || pct === undefined || Number.isNaN(pct)) return '';
  const rounded = Math.abs(pct) >= 10 ? Math.round(pct) : Math.round(pct * 10) / 10;
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

/** Axis label of a trend bucket for the chosen interval. */
export function bucketLabel(start: string, interval: string): string {
  // The backend sends local wall time with its offset; keep the wall time as sent.
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(start);
  if (!m) return start;
  const [, y, mo, d, h] = m;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const month = months[Number(mo) - 1] ?? mo;
  if (interval === 'hour') return `${h ?? '00'}:00`;
  if (interval === 'month') return `${month} ${y}`;
  return `${Number(d)} ${month}`;
}
