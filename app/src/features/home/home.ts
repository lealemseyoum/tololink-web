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

/**
 * One line telling a Free workspace it is close to a limit (80% or more of a counted limit), with
 * what the next plan gives; `null` when nothing is close. `offer` returns the next plan's text for a key.
 */
export function nudgeFor(rows: UsageRow[], offer: (key: string) => string | null): string | null {
  const row = rows
    .filter((r) => r.progress != null && r.progress >= 0.8)
    .sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0))[0];
  if (!row) return null;
  const used =
    row.progress! >= 1
      ? `You've reached your ${row.label.toLowerCase()} limit.`
      : `You've used ${Math.round(row.progress! * 100)}% of your ${row.label.toLowerCase()}.`;
  const more = offer(row.key);
  return more ? `${used} The next plan has ${more}.` : used;
}

/** How many of `key` are used, or `null` while unknown. */
export function usedOf(usage: Usage[] | undefined, key: string): number | null {
  return usage?.find((u) => u.key === key)?.used ?? null;
}

/** "Up 25% on the week before", or an empty string when there is no comparison. */
export function engagementNote(change: number | null | undefined): string {
  if (change == null || Number.isNaN(change)) return '';
  const pct = Math.round(Math.abs(change));
  if (pct === 0) return 'Same as the week before';
  return `${change > 0 ? 'Up' : 'Down'} ${pct}% on the week before`;
}
