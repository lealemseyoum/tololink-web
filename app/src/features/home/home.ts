/** Helpers of the Home page (pure, unit-tested). */
import type { Entitlements, Usage } from '@/api/types';

export interface UsageRow {
  key: string;
  label: string;
  /** "12 of 50 used", "3 used" (unlimited), or for uncounted limits "30 days", "Up to 5", "Unlimited". */
  value: string;
  /** Share of the limit used (0 to 1) when the limit is counted and finite. */
  progress?: number;
  /** "this month" for the monthly link limit. */
  hint?: string;
}

/** The limits people meet first, in the order Bitly's usage card shows them. */
const USAGE_LIMITS: { key: string; label: string; unit: (n: number) => string }[] = [
  { key: 'links.per_month', label: 'Short links', unit: (n) => `${n} a month` },
  { key: 'qr.dynamic.max', label: 'Dynamic QR codes', unit: (n) => `Up to ${n}` },
  { key: 'pages.max', label: 'Pages', unit: (n) => `Up to ${n}` },
  { key: 'analytics.history_days', label: 'Analytics history', unit: (n) => `${n} days` },
  { key: 'members.max', label: 'Team members', unit: (n) => `Up to ${n}` },
];

/**
 * The rows of the usage card. With `usage` (the counted limits), those rows read "N of M used"
 * like the usage card people know; the other limits keep their plain description.
 */
export function usageRows(
  entitlements: Entitlements | undefined,
  usage: Usage[] | undefined = undefined,
): UsageRow[] {
  if (!entitlements) return [];
  const counted = new Map((usage ?? []).map((u) => [u.key, u]));
  return USAGE_LIMITS.filter((l) => l.key in entitlements.limits).map((l) => {
    const n = entitlements.limits[l.key];
    const u = counted.get(l.key);
    if (u) {
      const row: UsageRow = { key: l.key, label: l.label, value: `${u.used} used` };
      if (l.key === 'links.per_month') row.hint = 'this month';
      const limit = u.limit ?? null;
      if (limit != null) {
        row.value = `${u.used} of ${limit} used`;
        row.progress = limit > 0 ? Math.min(1, u.used / limit) : 1;
      }
      return row;
    }
    return { key: l.key, label: l.label, value: n == null ? 'Unlimited' : l.unit(n) };
  });
}

/** How many more of `key` the workspace may create, or null when unlimited or unknown. */
export function remaining(usage: Usage[] | undefined, key: string): number | null {
  const u = usage?.find((x) => x.key === key);
  if (!u || u.limit == null) return null;
  return Math.max(0, u.limit - u.used);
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
