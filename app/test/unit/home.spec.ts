import { describe, expect, it } from 'vitest';

import type { Entitlements } from '@/api/types';
import { displayUrl, prefillFromQuery, usageRows } from '@/features/home/home';

describe('displayUrl', () => {
  it('drops the scheme', () => {
    expect(displayUrl('https://tolink.et/meskel')).toBe('tolink.et/meskel');
    expect(displayUrl('http://tolink.et/a')).toBe('tolink.et/a');
  });
});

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
