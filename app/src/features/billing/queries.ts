import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';

import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import {
  createCheckout,
  fetchEntitlements,
  fetchPayments,
  fetchPlans,
  fetchUsage,
  verifyPayment,
} from './api';
import type { CheckoutIn } from '@/api/types';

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

export function usePayments(enabled: () => boolean = () => true) {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'payments')),
    queryFn: () => fetchPayments(store.currentId!),
    enabled: computed(() => !!store.currentId && enabled()),
  });
}

/** Start a checkout; the caller sends the browser to `checkout_url`. */
export function useCheckout() {
  const store = useWorkspaceStore();
  return useMutation({ mutationFn: (body: CheckoutIn) => createCheckout(store.currentId!, body) });
}

/** How often and how many times the return page asks while Chapa still says "pending". */
export const VERIFY_EVERY_MS = 3000;
export const VERIFY_ATTEMPTS = 10;

/**
 * The payment the customer comes back from Chapa with (`?payment=<id>`), checked with the server and
 * re-checked while it is pending. When it turns paid, the plan, usage and payment list are reloaded.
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
      const payment = await verifyPayment(store.currentId!, paymentId()!);
      if (payment.status !== 'pending') {
        for (const part of ['entitlements', 'usage', 'payments']) {
          await qc.invalidateQueries({ queryKey: wsKey(store.currentId, part) });
        }
      }
      return payment;
    },
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' && attempts < VERIFY_ATTEMPTS
        ? VERIFY_EVERY_MS
        : false,
    gcTime: 0,
    retry: false,
  });
}
