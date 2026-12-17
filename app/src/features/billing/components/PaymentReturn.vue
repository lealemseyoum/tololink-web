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

import { formatDate } from '../format';
import { usePaymentReturn, usePlans } from '../queries';

/**
 * What happened to the payment the customer comes back from Chapa with (`?payment=<id>`): the server
 * checks it with Chapa, and while Chapa still says "pending" we ask again every few seconds.
 */
const route = useRoute();
const router = useRouter();
const paymentId = computed(() => {
  const q = route.query.payment;
  return typeof q === 'string' && q ? q : null;
});
const payment = usePaymentReturn(() => paymentId.value);
const plans = usePlans();

type State = 'checking' | 'paid' | 'waiting' | 'failed' | 'review' | 'error';
const state = computed<State>(() => {
  if (payment.isError.value) return 'error';
  const p = payment.data.value;
  if (!p) return 'checking';
  if (p.status === 'pending')
    return payment.isFetching.value || payment.isRefetching.value ? 'checking' : 'waiting';
  return p.status;
});
const tone = computed(() =>
  state.value === 'failed' || state.value === 'review' || state.value === 'error'
    ? 'destructive'
    : 'default',
);
const planName = computed(() => {
  const code = payment.data.value?.plan;
  return plans.data.value?.find((p) => p.code === code)?.name ?? code ?? 'new';
});
const message = computed(() => {
  const p = payment.data.value;
  switch (state.value) {
    case 'checking':
      return 'Checking your payment with Chapa…';
    case 'paid':
      return `Payment received. Your ${planName.value} plan runs until ${formatDate(p?.period_end)}.`;
    case 'waiting':
      return "Chapa hasn't confirmed the payment yet. If you paid, this can take a few minutes.";
    case 'failed':
      return 'Chapa reported that the payment failed or was cancelled. Your plan has not changed; you can try again.';
    case 'review':
      return `Chapa confirmed a payment, but not for the amount we asked for, so we changed nothing. Please contact ToloLink and quote ${p?.id}.`;
    default:
      return "We couldn't check the payment just now. Reload this page in a moment.";
  }
});

function recheck() {
  void payment.refetch();
}

function dismiss() {
  void router.replace({ query: { ...route.query, payment: undefined } });
}
</script>
