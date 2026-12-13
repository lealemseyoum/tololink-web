import { describe, expect, it } from 'vitest';

import type { Entitlements } from '@/api/types';
import { prefillFromQuery, remaining, usageRows } from '@/features/home/home';

describe('usageRows', () => {
  it('lists the limits people meet first, in a fixed order', () => {
    const e = {
      plan: 'free',
      capabilities: {},
      limits: {
        'members.max': 1,
        'analytics.history_days': 30,
        'qr.dynamic.max': 5,
        'links.per_month': 50,
      },
    } as unknown as Entitlements;
    expect(usageRows(e).map((r) => [r.label, r.value])).toEqual([
      ['Short links', '50 a month'],
      ['Dynamic QR codes', 'Up to 5'],
      ['Analytics history', '30 days'],
      ['Team members', 'Up to 1'],
    ]);
  });

  it('says Unlimited for a null limit and skips unknown keys', () => {
    const e = {
      plan: 'pro',
      capabilities: {},
      limits: { 'links.per_month': null },
    } as unknown as Entitlements;
    expect(usageRows(e)).toEqual([
      { key: 'links.per_month', label: 'Short links', value: 'Unlimited' },
    ]);
    expect(usageRows(undefined)).toEqual([]);
  });
});

describe('usageRows with usage', () => {
  const e = {
    plan: 'free',
    capabilities: {},
    limits: { 'links.per_month': 50, 'qr.dynamic.max': 5, 'pages.max': null, 'members.max': 1 },
  } as unknown as Entitlements;
  const usage = [
    { key: 'links.per_month', used: 12, limit: 50 },
    { key: 'qr.dynamic.max', used: 5, limit: 5 },
    { key: 'pages.max', used: 3, limit: null },
  ];

  it('reads "N of M used" for counted limits and keeps the others', () => {
    expect(usageRows(e, usage)).toEqual([
      {
        key: 'links.per_month',
        label: 'Short links',
        value: '12 of 50 used',
        progress: 0.24,
        hint: 'this month',
      },
      { key: 'qr.dynamic.max', label: 'Dynamic QR codes', value: '5 of 5 used', progress: 1 },
      { key: 'pages.max', label: 'Pages', value: '3 used' },
      { key: 'members.max', label: 'Team members', value: 'Up to 1' },
    ]);
  });

  it('says how many are left', () => {
    expect(remaining(usage, 'links.per_month')).toBe(38);
    expect(remaining(usage, 'qr.dynamic.max')).toBe(0);
    expect(remaining(usage, 'pages.max')).toBeNull();
    expect(remaining(undefined, 'links.per_month')).toBeNull();
  });
});

describe('prefillFromQuery', () => {
  it('reads the URL and kind sent by the homepage', () => {
    expect(prefillFromQuery({ url: ' example.com/menu ', type: 'qr' })).toEqual({
      url: 'example.com/menu',
      kind: 'qr',
    });
    expect(prefillFromQuery({ url: 'example.com' })).toEqual({ url: 'example.com', kind: 'link' });
  });

  it('ignores an empty or missing URL', () => {
    expect(prefillFromQuery({})).toBeNull();
    expect(prefillFromQuery({ url: '  ' })).toBeNull();
  });
});
