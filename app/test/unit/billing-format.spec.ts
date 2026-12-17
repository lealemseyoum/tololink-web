import { describe, expect, it } from 'vitest';

import type { Plan } from '@/api/types';
import { etbMinor, formatDate, formatPrice } from '@/features/billing/format';

const pro: Plan = {
  code: 'pro',
  name: 'Pro',
  prices: [
    { currency: 'USD', billing_period: 'month', amount_minor: 2500 },
    { currency: 'ETB', billing_period: 'month', amount_minor: 150_000 },
    { currency: 'ETB', billing_period: 'year', amount_minor: 1_500_000 },
  ],
  capabilities: {},
  limits: {},
};

describe('billing format', () => {
  it('finds the birr price of a period, ignoring other currencies', () => {
    expect(etbMinor(pro, 'month')).toBe(150_000);
    expect(etbMinor(pro, 'year')).toBe(1_500_000);
    expect(etbMinor({ ...pro, prices: [pro.prices[0]!] }, 'month')).toBeNull();
  });

  it('shows santim as birr, and zero as Free', () => {
    expect(formatPrice(150_000)).toContain('1,500.00');
    expect(formatPrice(150_000)).toContain('ETB');
    expect(formatPrice(0)).toBe('Free');
  });

  it('formats dates, and nothing for a missing one', () => {
    expect(formatDate('2027-01-17T09:00:00Z')).toBe('Jan 17, 2027');
    expect(formatDate(null)).toBe('');
  });
});
