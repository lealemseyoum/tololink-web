/** Helpers of the Home page (pure, unit-tested). */
import type { Entitlements } from '@/api/types';

/** A short URL as people say it: no scheme. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '');
}

export interface UsageRow {
  key: string;
  label: string;
  /** "50 a month", "Up to 5", "Unlimited". */
  value: string;
}

/** The limits people meet first, in the order Bitly's usage card shows them. */
const USAGE_LIMITS: { key: string; label: string; unit: (n: number) => string }[] = [
  { key: 'links.per_month', label: 'Short links', unit: (n) => `${n} a month` },
  { key: 'qr.dynamic.max', label: 'Dynamic QR codes', unit: (n) => `Up to ${n}` },
  { key: 'analytics.history_days', label: 'Analytics history', unit: (n) => `${n} days` },
  { key: 'members.max', label: 'Team members', unit: (n) => `Up to ${n}` },
];

export function usageRows(entitlements: Entitlements | undefined): UsageRow[] {
  if (!entitlements) return [];
  return USAGE_LIMITS.filter((l) => l.key in entitlements.limits).map((l) => {
    const n = entitlements.limits[l.key];
    return { key: l.key, label: l.label, value: n == null ? 'Unlimited' : l.unit(n) };
  });
}

/** What the homepage's hero form asked for (`?url=...&type=link|qr`), or null. */
export function prefillFromQuery(query: Record<string, unknown>): {
  url: string;
  kind: 'link' | 'qr';
} | null {
  const raw = Array.isArray(query.url) ? query.url[0] : query.url;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  return { url: raw.trim().slice(0, 2048), kind: query.type === 'qr' ? 'qr' : 'link' };
}
