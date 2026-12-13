import { describe, expect, it } from 'vitest';

import type { Report } from '@/api/types';
import { busiestHour, hourLabel, weekInsights } from '@/features/analytics/insights';

const c = (clicks: number, scans = 0) => ({
  clicks,
  scans,
  total: clicks + scans,
  unique_visitors: clicks + scans,
});

const report = (extra: Partial<Report>): Report =>
  ({
    report: 'x',
    period: { start: '2026-12-06', end: '2026-12-12', days: 7, time_zone: null, truncated: false },
    filters: {},
    totals: c(0),
    sections: {},
    ...extra,
  }) as unknown as Report;

describe('hourLabel', () => {
  it('reads a 12-hour clock', () => {
    expect([0, 9, 12, 14, 23].map(hourLabel)).toEqual(['12 AM', '9 AM', '12 PM', '2 PM', '11 PM']);
  });
});

describe('busiestHour', () => {
  it('adds up each hour of the day across days', () => {
    const traffic = report({
      sections: {
        trend: [
          { start: '2026-12-10T09:00:00+03:00', ...c(5) },
          { start: '2026-12-10T14:00:00+03:00', ...c(4) },
          { start: '2026-12-11T14:00:00+03:00', ...c(3) },
        ],
      },
    });
    expect(busiestHour(traffic)).toBe(14);
    expect(busiestHour(report({ sections: { trend: [] } }))).toBeNull();
  });
});

describe('weekInsights', () => {
  it('writes one sentence per card', () => {
    const overview = report({ totals: c(150, 30), change: { total: 25 } });
    const traffic = report({
      sections: {
        links: [{ value: 1, title: 'Menu', short_url: 'https://tolink.et/menu', ...c(80, 20) }],
        referrers: [{ value: 't.me', ...c(60) }],
        trend: [{ start: '2026-12-10T18:00:00+03:00', ...c(9) }],
      },
    });
    expect(Object.fromEntries(weekInsights(overview, traffic).map((i) => [i.key, i.text]))).toEqual(
      {
        'top-link': 'Menu had 100 engagements.',
        change: '180 engagements, up 25% on the week before.',
        'busiest-hour': 'Most people engaged between 6 PM and 7 PM.',
        channel: 'Most engagements came from t.me.',
      },
    );
  });

  it('stays quiet without data', () => {
    expect(weekInsights(undefined, undefined).every((i) => i.text === '')).toBe(true);
    const down = weekInsights(report({ totals: c(1), change: { total: -40 } }), undefined);
    expect(down.find((i) => i.key === 'change')!.text).toBe(
      '1 engagement, down 40% on the week before.',
    );
  });
});
