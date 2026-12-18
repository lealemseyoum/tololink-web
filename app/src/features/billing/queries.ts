import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';

import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import type { PaymentState } from '@/api/types';

import {
  fetchEntitlements,
  fetchInvoices,
  fetchPaymentMethods,
  fetchPlans,
  fetchSubscription,
  fetchUsage,
  refreshPayment,
} from './api';
import { beginCheckout, rememberPayment } from './checkout';

export function useEntitlements() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'entitlements')),
    queryFn: () => fetchEntitlements(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

/** Counted usage; creating a link, QR code or page invalidates `wsKey(..., 'usage')`. */
export function useUsage() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'usage')),
    queryFn: () => fetchUsage(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

export function usePlans() {
  return useQuery({ queryKey: ['plans'], queryFn: fetchPlans, staleTime: 60 * 60_000 });
}

/** The workspace's subscription (`null`: none yet); only admins can read it. */
export function useSubscription(enabled: () => boolean = () => true) {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'subscription')),
    queryFn: () => fetchSubscription(store.currentId!),
    enabled: computed(() => !!store.currentId && enabled()),
  });
}

/** The workspace's invoices (what it was asked to pay, and what it paid). */
export function useInvoices(enabled: () => boolean = () => true) {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'invoices')),
    queryFn: () => fetchInvoices(store.currentId!),
    enabled: computed(() => !!store.currentId && enabled()),
  });
}

/** The ways to pay in birr; none means the server has no payment provider yet. */
export function usePaymentMethods() {
  return useQuery({
    queryKey: ['payment-methods', 'ETB'],
    queryFn: fetchPaymentMethods,
    staleTime: 5 * 60_000,
  });
}

/** Start a checkout; the caller sends the browser to `url`. */
export function useCheckout() {
  const store = useWorkspaceStore();
  return useMutation({
    mutationFn: async (args: { plan: string; interval: 'month' | 'year' }) => {
      const workspaceId = store.currentId!;
      // Chapa sends the customer back here; the payment id travels in this tab's session storage.
      const returnUrl = `${window.location.origin}/settings/workspace/plan?payment=return`;
      const started = await beginCheckout(workspaceId, args.plan, args.interval, returnUrl);
      rememberPayment(workspaceId, started.paymentId);
      return started;
    },
  });
}

/** How often and how many times the return page asks while Chapa still says "pending". */
export const VERIFY_EVERY_MS = 3000;
export const VERIFY_ATTEMPTS = 10;

/** `created`, `requires_action` and `processing` are authkit's "not decided yet". */
export function isPending(payment: PaymentState): boolean {
  return ['created', 'requires_action', 'processing'].includes(payment.status);
}

/**
 * The payment the customer comes back from Chapa with, checked with the server and re-checked while it is
 * pending. When it is decided, the plan, usage and invoice list are reloaded.
 */
export function usePaymentReturn(paymentId: () => string | null) {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  let attempts = 0;
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'payment-return', paymentId())),
    enabled: computed(() => !!store.currentId && !!paymentId()),
    queryFn: async () => {
      attempts += 1;
      const payment = await refreshPayment(store.currentId!, paymentId()!);
      if (!isPending(payment)) {
        for (const part of ['entitlements', 'usage', 'invoices']) {
          await qc.invalidateQueries({ queryKey: wsKey(store.currentId, part) });
        }
      }
      return payment;
    },
    refetchInterval: (query) =>
      query.state.data && isPending(query.state.data) && attempts < VERIFY_ATTEMPTS
        ? VERIFY_EVERY_MS
        : false,
    gcTime: 0,
    retry: false,
  });
}
