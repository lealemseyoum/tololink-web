/**
 * Paying for a plan is three of authkit's calls in a row (ADR 0014): a subscription for the plan and period,
 * then a payment for its invoice. This picks the calls from what the workspace has already.
 */
import type { Subscription } from '@/api/types';

import * as real from './api';

/** The calls `beginCheckout` makes (tests pass fakes). */
export interface BillingCalls {
  fetchSubscription: typeof real.fetchSubscription;
  subscribe: typeof real.subscribe;
  changePlan: typeof real.changePlan;
  cancelNow: typeof real.cancelNow;
  startPayment: typeof real.startPayment;
}

export interface Started {
  paymentId: string;
  /** Chapa's page: send the browser here. */
  url: string;
}

/**
 * Subscribe to `plan` for `interval` (unless the workspace is already subscribed) and start paying.
 *
 * - No subscription: subscribe, then pay.
 * - One that was never paid (`pending`): reuse it, switching the plan; another period needs a new subscription.
 * - A running one (renewing): authkit invoices the subscription's own plan and period, so a different plan or
 *   period is refused here (it would charge something other than what the button promised). Outside the last
 *   days of the period the server answers 409 "already paid".
 */
export async function beginCheckout(
  workspaceId: string,
  plan: string,
  interval: 'month' | 'year',
  returnUrl: string,
  calls: BillingCalls = real,
): Promise<Started> {
  const current: Subscription | null = await calls.fetchSubscription(workspaceId);
  if (current === null) {
    await calls.subscribe(workspaceId, plan, interval);
  } else if (current.status === 'pending') {
    if (current.interval !== interval) {
      await calls.cancelNow(workspaceId);
      await calls.subscribe(workspaceId, plan, interval);
    } else if (current.plan_code !== plan) {
      await calls.changePlan(workspaceId, plan);
    }
  } else if (current.plan_code !== plan || current.interval !== interval) {
    throw new Error(
      `The workspace is subscribed to ${current.plan_code} (${current.interval}ly); renew that, or wait for it to end before choosing another.`,
    );
  }
  const checkout = await calls.startPayment(workspaceId, returnUrl);
  const url = checkout.next_action.url;
  if (checkout.next_action.type !== 'redirect' || typeof url !== 'string') {
    throw new Error('The payment provider did not give a page to pay on.');
  }
  return { paymentId: checkout.payment_id, url };
}

const STORAGE_KEY = 'tololink.payment';

/** Remember which payment the browser is away paying, so the return page can follow it. */
export function rememberPayment(workspaceId: string, paymentId: string): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ workspaceId, paymentId }));
}

/** The payment started in this tab for `workspaceId`, if any. */
export function rememberedPayment(workspaceId: string | null): string | null {
  const raw = sessionStorage.getItem(STORAGE_KEY);
  if (!raw || !workspaceId) return null;
  try {
    const saved = JSON.parse(raw) as { workspaceId?: string; paymentId?: string };
    return saved.workspaceId === workspaceId && saved.paymentId ? saved.paymentId : null;
  } catch {
    return null;
  }
}

export function forgetPayment(): void {
  sessionStorage.removeItem(STORAGE_KEY);
}
