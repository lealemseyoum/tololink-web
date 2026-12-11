/**
 * Page analytics (`/analytics/pages...`): a page's report, every page together (the Pages tab of
 * Analytics), and views for the pages list.
 *
 * Page breakdowns count views, not engagements; `pageRows` gives them the shape the shared
 * analytics cards draw (`total` = views), so the page screen reuses those cards as they are.
 */
import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, type MaybeRefOrGetter, toValue } from 'vue';

import { api, inWorkspace, unwrap } from '@/api/client';
import type { PageReport } from '@/api/types';
import type { Interval, ReportFilters } from '@/features/analytics/filters';
import { toApiQuery, viewerTimeZone } from '@/features/analytics/filters';
import {
  formatChange,
  formatCount,
  type BreakdownRow,
  type TrendSeries,
} from '@/features/analytics/rows';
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

/**
 * Every page of the workspace together. Pages have no links, tags, campaigns or channels of their
 * own, so only the period, country, device type and bots filters apply.
 */
export async function fetchPagesSummary(
  ws: string,
  filters: ReportFilters,
  interval: Interval,
  tz: string,
): Promise<PageReport> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { channel, link_id, tag, campaign_id, ...query } = toApiQuery(filters, tz);
  return unwrap(
    api.GET('/api/v1/analytics/pages-summary', {
      ...inWorkspace(ws),
      params: { query: { ...query, interval, limit: 50 } },
    }),
  );
}

/** True when a filter that pages ignore (link, tag, campaign, channel) is set. */
export function hasLinkFilters(f: ReportFilters): boolean {
  return !!(f.linkId || f.tag || f.campaignId || f.channel);
}

export function usePagesSummary(
  filters: MaybeRefOrGetter<ReportFilters>,
  interval: MaybeRefOrGetter<Interval>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const store = useWorkspaceStore();
  const tz = viewerTimeZone();
  return useQuery({
    queryKey: computed(() => [
      ...wsKey(store.currentId, 'analytics', 'pages-summary'),
      toApiQuery(
        { ...toValue(filters), linkId: null, tag: null, campaignId: null, channel: null },
        tz,
      ),
      toValue(interval),
    ]),
    queryFn: () => fetchPagesSummary(store.currentId!, toValue(filters), toValue(interval), tz),
    enabled: computed(() => !!store.currentId && toValue(enabled)),
    placeholderData: keepPreviousData,
  });
}

export interface TopPageRow {
  value: string;
  title: string;
  url: string;
  views: number;
  unique_visitors: number;
  clicks: number;
}

/** The most viewed pages, in the shared cards' shape (`total` is views, `value` the page id). */
export function topPages(report: PageReport | undefined): BreakdownRow[] {
  const found = (report?.sections?.pages ?? []) as unknown as TopPageRow[];
  return found.map((p) => ({
    value: p.value,
    title: p.title,
    total: p.views,
    clicks: p.clicks,
    scans: 0,
    unique_visitors: p.unique_visitors,
  }));
}

export interface PageTile {
  key: string;
  label: string;
  value: string;
  change: string;
  up: boolean;
}

/** Views, unique visitors, link clicks and click-through rate, with the change where known. */
export function pageTiles(report: PageReport | undefined): PageTile[] {
  const t = report?.totals;
  const change = report?.change ?? {};
  const tile = (key: string, label: string, value: string, pct?: number | null): PageTile => ({
    key,
    label,
    value,
    change: formatChange(pct),
    up: (pct ?? 0) >= 0,
  });
  return [
    tile('views', 'Views', formatCount(t?.views ?? 0), change.views),
    tile(
      'unique_visitors',
      'Unique visitors',
      formatCount(t?.unique_visitors ?? 0),
      change.unique_visitors,
    ),
    tile('clicks', 'Link clicks', formatCount(t?.clicks ?? 0), change.clicks),
    tile('ctr', 'Click-through rate', formatRate(t?.ctr)),
  ];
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
