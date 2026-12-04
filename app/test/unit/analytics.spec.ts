import { describe, expect, it } from 'vitest';

import {
  DEFAULT_FILTERS,
  defaultInterval,
  filtersFromQuery,
  filtersToQuery,
  toApiQuery,
} from '@/features/analytics/filters';
import { bucketLabel, countryName, formatChange, languageName } from '@/features/analytics/rows';

describe('report filters in the URL', () => {
  it('defaults to the last 30 days', () => {
    expect(filtersFromQuery({})).toEqual(DEFAULT_FILTERS);
    expect(filtersToQuery(DEFAULT_FILTERS)).toEqual({});
  });

  it('round-trips every filter', () => {
    const f = {
      ...DEFAULT_FILTERS,
      period: 'custom' as const,
      start: '2026-11-01',
      end: '2026-11-30',
      channel: 'scan' as const,
      linkId: 7,
      tag: 'promo',
      campaignId: '01a23ffe-430b-73bf-8ba1-dba40d196228',
      country: 'ET',
      deviceType: 'mobile' as const,
      includeBots: true,
    };
    const q = filtersToQuery(f) as Record<string, string>;
    expect(filtersFromQuery(q)).toEqual(f);
  });

  it('ignores invalid values', () => {
    expect(
      filtersFromQuery({
        period: 'custom',
        start: 'yesterday',
        channel: 'carrier-pigeon',
        link_id: '-3',
        campaign_id: 'x',
        country: 'Ethiopia',
        device_type: 'toaster',
      }),
    ).toEqual(DEFAULT_FILTERS);
    expect(filtersFromQuery({ country: 'et' }).country).toBe('ET');
  });
});

describe('toApiQuery', () => {
  it('sends only set filters and the time zone', () => {
    expect(toApiQuery(DEFAULT_FILTERS, 'Africa/Addis_Ababa')).toEqual({
      period: '30d',
      tz: 'Africa/Addis_Ababa',
    });
    expect(toApiQuery({ ...DEFAULT_FILTERS, channel: 'click', linkId: 3 }, 'UTC')).toEqual({
      period: '30d',
      tz: 'UTC',
      channel: 'click',
      link_id: 3,
    });
  });
});

describe('defaultInterval', () => {
  it('fits the period', () => {
    expect(defaultInterval({ ...DEFAULT_FILTERS, period: 'today' })).toBe('hour');
    expect(defaultInterval(DEFAULT_FILTERS)).toBe('day');
    expect(defaultInterval({ ...DEFAULT_FILTERS, period: '90d' })).toBe('week');
    const custom = { ...DEFAULT_FILTERS, period: 'custom' as const };
    expect(defaultInterval({ ...custom, start: '2026-01-01', end: '2026-01-02' })).toBe('hour');
    expect(defaultInterval({ ...custom, start: '2026-01-01', end: '2026-06-30' })).toBe('week');
    expect(defaultInterval({ ...custom, start: '2024-01-01', end: '2026-06-30' })).toBe('month');
  });
});

describe('display helpers', () => {
  it('formats changes', () => {
    expect(formatChange(12.345)).toBe('+12%');
    expect(formatChange(-3.14)).toBe('-3.1%');
    expect(formatChange(null)).toBe('');
  });

  it('labels buckets by interval from the local wall time', () => {
    expect(bucketLabel('2026-12-04T00:00:00+03:00', 'day')).toBe('4 Dec');
    expect(bucketLabel('2026-12-04T15:00:00+03:00', 'hour')).toBe('15:00');
    expect(bucketLabel('2026-12-01T00:00:00+03:00', 'month')).toBe('Dec 2026');
  });

  it('names countries and languages', () => {
    expect(countryName('ET')).toBe('Ethiopia');
    expect(countryName(null)).toBe('Unknown');
    expect(languageName('am')).toBe('Amharic');
  });
});
