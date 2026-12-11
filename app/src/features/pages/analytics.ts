/**
 * A page's analytics (`/analytics/pages/...`): its report, and views for the pages list.
 *
 * Page breakdowns count views, not engagements; `pageRows` gives them the shape the shared
 * analytics cards draw (`total` = views), so the page screen reuses those cards as they are.
 */
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, type MaybeRefOrGetter, toValue } from 'vue';

import { api, inWorkspace, unwrap } from '@/api/client';
import type { PageReport } from '@/api/types';
import type { Interval } from '@/features/analytics/filters';
import { viewerTimeZone } from '@/features/analytics/filters';
import type { BreakdownRow, TrendSeries } from '@/features/analytics/rows';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

export type PagePeriod = 'today' | '7d' | '30d' | '90d';

export interface PageReportQuery {
  period: PagePeriod;
  interval: Interval;
}

export async function fetchPageReport(
  ws: string,
  pageId: string,
  q: PageReportQuery,
  tz: string,
): Promise<PageReport> {
  return unwrap(
    api.GET('/api/v1/analytics/pages/{page_id}', {
      ...inWorkspace(ws),
      params: {
        path: { page_id: pageId },
        query: { period: q.period, interval: q.interval, tz, limit: 20 },
      },
    }),
  );
}

/** All-time views of each page (bots excluded), by page id. */
export async function fetchPageViews(ws: string, ids: string[]): Promise<Record<string, number>> {
  if (!ids.length) return {};
  const found = await unwrap(
    api.GET('/api/v1/analytics/pages', {
      ...inWorkspace(ws),
      params: { query: { ids: ids.slice(0, 200) } },
    }),
  );
  return Object.fromEntries(found.map((p) => [p.page_id, p.views]));
}

export function usePageReport(
  pageId: MaybeRefOrGetter<string | null>,
  query: MaybeRefOrGetter<PageReportQuery>,
) {
  const store = useWorkspaceStore();
  const tz = viewerTimeZone();
  return useQuery({
    queryKey: computed(() => [
      ...wsKey(store.currentId, 'analytics', 'page'),
      toValue(pageId),
      toValue(query),
    ]),
    queryFn: () => fetchPageReport(store.currentId!, toValue(pageId)!, toValue(query), tz),
    enabled: computed(() => !!store.currentId && !!toValue(pageId)),
    placeholderData: keepPreviousData,
  });
}

/** A view breakdown in the shared cards' shape: `total` is views. */
export function pageRows(report: PageReport | undefined, section: string): BreakdownRow[] {
  const found = (report?.sections?.[section] ?? []) as {
    value: string | null;
    views: number;
    unique_visitors: number;
    country?: string | null;
    region?: string | null;
  }[];
  return found.map((r) => ({
    value: r.value,
    total: r.views,
    clicks: 0,
    scans: 0,
    unique_visitors: r.unique_visitors,
    country: r.country ?? null,
    region: r.region ?? null,
  }));
}

export interface PageTrendPoint {
  start: string;
  views: number;
  clicks: number;
  unique_visitors: number;
}

export function pageTrend(report: PageReport | undefined): PageTrendPoint[] {
  return (report?.sections?.trend ?? []) as unknown as PageTrendPoint[];
}

// Categorical slots 1 and 2 of the validated reference palette (blue, orange).
export const PAGE_SERIES: TrendSeries[] = [
  { key: 'views', label: 'Views', color: '#2a78d6' },
  { key: 'clicks', label: 'Link clicks', color: '#eb6834' },
];

export interface PageLinkRow {
  value: number;
  url: string;
  short_url: string | null;
  clicks: number;
  unique_visitors: number;
}

export function pageLinks(report: PageReport | undefined): PageLinkRow[] {
  return (report?.sections?.links ?? []) as unknown as PageLinkRow[];
}

/** `12.34` → `12.3%`; null (no views) → `–`. */
export function formatRate(pct: number | null | undefined): string {
  if (pct === null || pct === undefined) return '–';
  return `${Math.round(pct * 10) / 10}%`;
}

const TAP_LABELS: Record<string, string> = {
  phone: 'Phone',
  email: 'Email',
  share: 'Share',
  save_contact: 'Save contact',
};

/** Taps on the page's tracked buttons (phone, email, share, save contact), most first; zeros left out. */
export function tapRows(report: PageReport | undefined): BreakdownRow[] {
  const actions = report?.totals.actions ?? {};
  return Object.entries(actions)
    .filter(([, n]) => n > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([action, n]) => ({
      value: TAP_LABELS[action] ?? action,
      total: n,
      clicks: 0,
      scans: 0,
      unique_visitors: 0,
    }));
}
