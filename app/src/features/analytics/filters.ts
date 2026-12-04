/**
 * Report filters, kept in the page URL so a report can be bookmarked and shared
 * (pure, unit-tested). Names follow the backend's report query parameters.
 */
import type { LocationQuery, LocationQueryRaw } from 'vue-router';

export const PERIODS = ['today', '7d', '30d', '90d', 'custom'] as const;
export type Period = (typeof PERIODS)[number];
export const CHANNELS = ['click', 'scan'] as const;
export type Channel = (typeof CHANNELS)[number];
export const DEVICE_TYPES = ['mobile', 'desktop', 'tablet', 'other'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];
export const INTERVALS = ['hour', 'day', 'week', 'month'] as const;
export type Interval = (typeof INTERVALS)[number];

export interface ReportFilters {
  period: Period;
  /** `YYYY-MM-DD`, local days; custom period only. */
  start: string | null;
  end: string | null;
  channel: Channel | null;
  linkId: number | null;
  tag: string | null;
  campaignId: string | null;
  country: string | null;
  deviceType: DeviceType | null;
  includeBots: boolean;
}

export const DEFAULT_FILTERS: ReportFilters = {
  period: '30d',
  start: null,
  end: null,
  channel: null,
  linkId: null,
  tag: null,
  campaignId: null,
  country: null,
  deviceType: null,
  includeBots: false,
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

function one(q: LocationQuery, key: string): string | null {
  const v = q[key];
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === 'string' && s !== '' ? s : null;
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | null {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

/** Filters from the URL; anything invalid falls back to the default. */
export function filtersFromQuery(q: LocationQuery): ReportFilters {
  const start = one(q, 'start');
  const end = one(q, 'end');
  const custom =
    oneOf(one(q, 'period'), PERIODS) === 'custom' &&
    !!start &&
    DATE.test(start) &&
    !!end &&
    DATE.test(end);
  const linkId = Number(one(q, 'link_id'));
  const campaign = one(q, 'campaign_id');
  const country = one(q, 'country');
  const period = oneOf(one(q, 'period'), PERIODS) ?? DEFAULT_FILTERS.period;
  return {
    period: period === 'custom' && !custom ? DEFAULT_FILTERS.period : period,
    start: custom ? start : null,
    end: custom ? end : null,
    channel: oneOf(one(q, 'channel'), CHANNELS),
    linkId: Number.isInteger(linkId) && linkId > 0 ? linkId : null,
    tag: one(q, 'tag')?.slice(0, 50) ?? null,
    campaignId: campaign && UUID.test(campaign) ? campaign : null,
    country: country && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : null,
    deviceType: oneOf(one(q, 'device_type'), DEVICE_TYPES),
    includeBots: one(q, 'include_bots') === 'true',
  };
}

/** The URL query for `filters`, leaving out defaults so URLs stay short. */
export function filtersToQuery(f: ReportFilters): LocationQueryRaw {
  const q: LocationQueryRaw = {};
  if (f.period !== DEFAULT_FILTERS.period) q.period = f.period;
  if (f.period === 'custom') {
    q.start = f.start;
    q.end = f.end;
  }
  if (f.channel) q.channel = f.channel;
  if (f.linkId) q.link_id = String(f.linkId);
  if (f.tag) q.tag = f.tag;
  if (f.campaignId) q.campaign_id = f.campaignId;
  if (f.country) q.country = f.country;
  if (f.deviceType) q.device_type = f.deviceType;
  if (f.includeBots) q.include_bots = 'true';
  return q;
}

/** Query parameters of the report endpoints (`tz` is the viewer's time zone). */
export interface ApiReportQuery {
  period: Period;
  tz: string;
  start?: string;
  end?: string;
  channel?: Channel;
  link_id?: number;
  tag?: string;
  campaign_id?: string;
  country?: string;
  device_type?: DeviceType;
  include_bots?: boolean;
}

export function toApiQuery(f: ReportFilters, tz: string): ApiReportQuery {
  const q: ApiReportQuery = { period: f.period, tz };
  if (f.period === 'custom' && f.start && f.end) {
    q.start = f.start;
    q.end = f.end;
  }
  if (f.channel) q.channel = f.channel;
  if (f.linkId) q.link_id = f.linkId;
  if (f.tag) q.tag = f.tag;
  if (f.campaignId) q.campaign_id = f.campaignId;
  if (f.country) q.country = f.country;
  if (f.deviceType) q.device_type = f.deviceType;
  if (f.includeBots) q.include_bots = true;
  return q;
}

/** Trend buckets that give a readable number of points for the period. */
export function defaultInterval(f: ReportFilters): Interval {
  if (f.period === 'today') return 'hour';
  if (f.period === '90d') return 'week';
  if (f.period === 'custom' && f.start && f.end) {
    const days = (Date.parse(f.end) - Date.parse(f.start)) / 86_400_000 + 1;
    if (days <= 2) return 'hour';
    if (days > 370) return 'month';
    if (days > 62) return 'week';
  }
  return 'day';
}

/** The viewer's IANA time zone, falling back to the backend's default. */
export function viewerTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Addis_Ababa';
  } catch {
    return 'Africa/Addis_Ababa';
  }
}
