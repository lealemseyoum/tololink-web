<template>
  <Alert v-if="paymentId" :variant="tone" data-test="payment-return" :data-status="state">
    <Loader2 v-if="state === 'checking'" class="animate-spin" />
    <CheckCircle2 v-else-if="state === 'paid'" class="text-success" />
    <AlertTriangle v-else />
    <AlertDescription>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span class="flex-1" data-test="payment-message">{{ message }}</span>
        <Button v-if="state === 'waiting'" size="sm" variant="outline" @click="recheck">
          Check again
        </Button>
        <Button size="sm" variant="ghost" data-test="payment-dismiss" @click="dismiss">
          Dismiss
        </Button>
      </div>
    </AlertDescription>
  </Alert>
</template>

<script setup lang="ts">
import { AlertTriangle, CheckCircle2, Loader2 } from '@lucide/vue';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useWorkspaceStore } from '@/features/workspaces/store';

import { forgetPayment, rememberedPayment } from '../checkout';
import { formatDate } from '../format';
import { isPending, useEntitlements, usePaymentReturn } from '../queries';

/**
 * What happened to the payment the customer comes back from Chapa with (`?payment=return`): the server
 * checks it with Chapa, and while Chapa still says "pending" we ask again every few seconds. The payment id
 * was kept in this tab when the checkout started.
 */
const route = useRoute();
const router = useRouter();
const store = useWorkspaceStore();
const paymentId = computed(() => (route.query.payment ? rememberedPayment(store.currentId) : null));
const payment = usePaymentReturn(() => paymentId.value);
const entitlements = useEntitlements();

type State = 'checking' | 'paid' | 'waiting' | 'failed' | 'review' | 'error';
const state = computed<State>(() => {
  if (payment.isError.value) return 'error';
  const p = payment.data.value;
  if (!p) return 'checking';
  if (p.failure_code === 'amount_mismatch') return 'review';
  if (isPending(p))
    return payment.isFetching.value || payment.isRefetching.value ? 'checking' : 'waiting';
  return ['failed', 'canceled', 'expired'].includes(p.status) ? 'failed' : 'paid';
});
const tone = computed(() =>
  state.value === 'failed' || state.value === 'review' || state.value === 'error'
    ? 'destructive'
    : 'default',
);
const message = computed(() => {
  const until = entitlements.data.value?.plan_until;
  switch (state.value) {
    case 'checking':
      return 'Checking your payment with Chapa…';
    case 'paid':
      return until
        ? `Payment received. Your plan runs until ${formatDate(until)}.`
        : 'Payment received. Your plan is being updated; reload in a moment.';
    case 'waiting':
      return "Chapa hasn't confirmed the payment yet. If you paid, this can take a few minutes.";
    case 'failed':
      return 'Chapa reported that the payment failed or was cancelled. Your plan has not changed; you can try again.';
    case 'review':
      return `Chapa confirmed a payment, but not for the amount we asked for, so we changed nothing. Please contact ToloLink and quote ${payment.data.value?.id}.`;
    default:
      return "We couldn't check the payment just now. Reload this page in a moment.";
  }
});

function recheck() {
  void payment.refetch();
}

function dismiss() {
  forgetPayment();
  void router.replace({ query: { ...route.query, payment: undefined } });
}
</script>
