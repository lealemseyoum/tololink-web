/** How prices and dates are shown on the plan screens. */
import type { Plan } from '@/api/types';

/** The price in birr for a billing period, in santim; `null` when the plan has none. */
export function etbMinor(plan: Plan, period: 'month' | 'year'): number | null {
  return (
    plan.prices.find((p) => p.currency === 'ETB' && p.billing_period === period)?.amount_minor ??
    null
  );
}

export function formatPrice(minor: number, currency = 'ETB'): string {
  if (minor === 0) return 'Free';
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('en', { dateStyle: 'medium' }).format(new Date(iso));
}
