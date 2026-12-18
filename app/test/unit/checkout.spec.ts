import { describe, expect, it, vi } from 'vitest';

import type { BillingCheckout, Subscription } from '@/api/types';
import {
  beginCheckout,
  forgetPayment,
  rememberedPayment,
  rememberPayment,
  type BillingCalls,
} from '@/features/billing/checkout';

const WS = 'ws-1';
const RETURN = 'https://app.test/settings/workspace/plan?payment=return';

const sub = (over: Partial<Subscription>): Subscription =>
  ({ plan_code: 'pro', status: 'pending', interval: 'month', ...over }) as Subscription;

function calls(
  current: Subscription | null,
  next_action: BillingCheckout['next_action'] = redirect,
) {
  const c = {
    fetchSubscription: vi.fn().mockResolvedValue(current),
    subscribe: vi.fn().mockResolvedValue(sub({})),
    changePlan: vi.fn().mockResolvedValue(sub({})),
    cancelNow: vi.fn().mockResolvedValue(sub({ status: 'canceled' })),
    startPayment: vi.fn().mockResolvedValue({ payment_id: 'pay-1', next_action }),
  };
  return c as typeof c & BillingCalls;
}
const redirect = { type: 'redirect', url: 'https://checkout.chapa.co/x' };

describe('beginCheckout', () => {
  it('subscribes when the workspace has no subscription, then pays', async () => {
    const c = calls(null);
    const started = await beginCheckout(WS, 'pro', 'year', RETURN, c);
    expect(c.subscribe).toHaveBeenCalledWith(WS, 'pro', 'year');
    expect(c.startPayment).toHaveBeenCalledWith(WS, RETURN);
    expect(started).toEqual({ paymentId: 'pay-1', url: 'https://checkout.chapa.co/x' });
  });

  it('reuses an unpaid subscription for the same plan and period', async () => {
    const c = calls(sub({ status: 'pending', plan_code: 'pro', interval: 'month' }));
    await beginCheckout(WS, 'pro', 'month', RETURN, c);
    expect(c.subscribe).not.toHaveBeenCalled();
    expect(c.changePlan).not.toHaveBeenCalled();
    expect(c.startPayment).toHaveBeenCalled();
  });

  it('switches an unpaid subscription to another plan', async () => {
    const c = calls(sub({ status: 'pending', plan_code: 'basic', interval: 'month' }));
    await beginCheckout(WS, 'pro', 'month', RETURN, c);
    expect(c.changePlan).toHaveBeenCalledWith(WS, 'pro');
    expect(c.subscribe).not.toHaveBeenCalled();
  });

  it('replaces an unpaid subscription of another period', async () => {
    const c = calls(sub({ status: 'pending', plan_code: 'pro', interval: 'month' }));
    await beginCheckout(WS, 'pro', 'year', RETURN, c);
    expect(c.cancelNow).toHaveBeenCalledWith(WS);
    expect(c.subscribe).toHaveBeenCalledWith(WS, 'pro', 'year');
  });

  it('only pays for a running subscription (renewal)', async () => {
    const c = calls(sub({ status: 'active' }));
    await beginCheckout(WS, 'pro', 'month', RETURN, c);
    expect(c.subscribe).not.toHaveBeenCalled();
    expect(c.cancelNow).not.toHaveBeenCalled();
    expect(c.startPayment).toHaveBeenCalled();
  });

  it('refuses to renew a running subscription as another plan or period', async () => {
    const c = calls(sub({ status: 'active', plan_code: 'pro', interval: 'month' }));
    await expect(beginCheckout(WS, 'pro', 'year', RETURN, c)).rejects.toThrow(/subscribed to pro/);
    await expect(beginCheckout(WS, 'business', 'month', RETURN, c)).rejects.toThrow(/subscribed/);
    expect(c.startPayment).not.toHaveBeenCalled();
  });

  it('refuses an answer that is not a page to pay on', async () => {
    const c = calls(null, { type: 'instructions', message: 'Pay at the bank' });
    await expect(beginCheckout(WS, 'pro', 'month', RETURN, c)).rejects.toThrow(/page to pay on/);
  });
});

describe('the payment kept while the browser is on Chapa', () => {
  it('is found again in the same workspace only, and can be forgotten', () => {
    rememberPayment(WS, 'pay-9');
    expect(rememberedPayment(WS)).toBe('pay-9');
    expect(rememberedPayment('other')).toBeNull();
    expect(rememberedPayment(null)).toBeNull();
    forgetPayment();
    expect(rememberedPayment(WS)).toBeNull();
  });
});
