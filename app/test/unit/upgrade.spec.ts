import { describe, expect, it } from 'vitest';

import { ApiError, toApiError } from '@/api/errors';
import type { Entitlements, Plan } from '@/api/types';
import { isPlanLimit, limitKey, offerFor, promptTitle } from '@/features/billing/upgrade';
import { engagementNote, nudgeFor, usedOf, type UsageRow } from '@/features/home/home';

const plan = (code: string, month: number, limits = {}, capabilities = {}): Plan => ({
  code,
  name: code === 'pro' ? 'Pro' : 'Free',
  prices: month ? [{ currency: 'ETB', billing_period: 'month', amount_minor: month }] : [],
  capabilities,
  limits,
});
const free = plan('free', 0, { 'links.per_month': 50, 'qr.dynamic.max': 5 });
const pro = plan(
  'pro',
  150_000,
  { 'links.per_month': 3000, 'qr.dynamic.max': null },
  { api_keys: true },
);
const ent = (limits: Record<string, number | null>): Entitlements => ({
  plan: 'free',
  capabilities: {},
  limits,
});

describe('plan limit errors', () => {
  it('recognises the server\'s "your plan does not allow this" answers', () => {
    expect(isPlanLimit(toApiError(403, { error: 'limit_reached', message: 'x' }))).toBe(true);
    expect(isPlanLimit(toApiError(403, { error: 'capability_missing', message: 'x' }))).toBe(true);
    expect(isPlanLimit(toApiError(403, { error: 'forbidden', message: 'x' }))).toBe(false);
    expect(isPlanLimit(toApiError(409, { error: 'limit_reached', message: 'x' }))).toBe(false);
    expect(isPlanLimit(new Error('boom'))).toBe(false);
  });

  it('reads the key from the detail the backend sends', () => {
    const e = (detail: object) => toApiError(403, { error: 'limit_reached', message: 'x', detail });
    expect(limitKey(e({ key: 'links.per_month', limit: 50 }))).toBe('links.per_month');
    expect(limitKey(e({ capability: 'api_keys' }))).toBe('api_keys');
    expect(limitKey(e({ limit: 'members.max', allowed: 2 }))).toBe('members.max');
    expect(limitKey(toApiError(403, { error: 'limit_reached', message: 'x' }))).toBeNull();
    expect(limitKey(new ApiError(403, 'limit_reached', 'x'))).toBeNull();
  });

  it('titles known keys and has a fallback', () => {
    expect(promptTitle('api_keys')).toBe('API keys are on paid plans');
    expect(promptTitle('nope')).toBe("This isn't in your plan");
    expect(promptTitle(null)).toBe("This isn't in your plan");
  });
});

describe('offerFor', () => {
  const plans = [free, pro];

  it('offers the cheapest paid plan that raises a limit', () => {
    const o = offerFor(plans, ent({ 'links.per_month': 50 }), 'links.per_month');
    expect(o?.plan.code).toBe('pro');
    expect(o?.text).toBe('3,000 new links a month');
    expect(o?.monthly).toBe(150_000);
  });

  it('says unlimited when the plan has no limit', () => {
    expect(offerFor(plans, ent({ 'qr.dynamic.max': 5 }), 'qr.dynamic.max')?.text).toBe(
      'Unlimited dynamic QR codes',
    );
  });

  it('offers a locked feature by capability, and nothing for an unknown key', () => {
    const o = offerFor(plans, ent({}), 'api_keys');
    expect(o?.plan.code).toBe('pro');
    expect(o?.text).toBeNull();
    expect(offerFor(plans, ent({}), 'export.xlsx')).toBeNull();
    expect(offerFor(plans, ent({}), 'mystery')).toBeNull();
    expect(offerFor(plans, ent({}), null)).toBeNull();
  });

  it('offers nothing when the current plan already has more', () => {
    expect(offerFor(plans, ent({ 'links.per_month': 5000 }), 'links.per_month')).toBeNull();
    expect(offerFor(plans, { ...ent({}), plan: 'pro' }, 'api_keys')).toBeNull();
  });
});

describe('home helpers', () => {
  const row = (key: string, label: string, progress?: number): UsageRow => ({
    key,
    label,
    value: '',
    ...(progress == null ? {} : { progress }),
  });

  it('nudges about the fullest limit from 80% up', () => {
    const rows = [row('a', 'Pages', 0.5), row('links.per_month', 'Short links', 0.9)];
    expect(nudgeFor(rows, () => '3,000 new links a month')).toBe(
      "You've used 90% of your short links. The next plan has 3,000 new links a month.",
    );
    expect(nudgeFor([row('x', 'Pages', 1)], () => null)).toBe("You've reached your pages limit.");
    expect(nudgeFor([row('x', 'Pages', 0.79), row('y', 'Notes')], () => 'x')).toBeNull();
  });

  it('reads usage and the weekly change', () => {
    expect(usedOf([{ key: 'pages.max', used: 3, limit: 5 }], 'pages.max')).toBe(3);
    expect(usedOf(undefined, 'pages.max')).toBeNull();
    expect(engagementNote(25)).toBe('Up 25% on the week before');
    expect(engagementNote(-9.6)).toBe('Down 10% on the week before');
    expect(engagementNote(0.2)).toBe('Same as the week before');
    expect(engagementNote(null)).toBe('');
  });
});
