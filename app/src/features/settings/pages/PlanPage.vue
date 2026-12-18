<template>
  <div class="grid gap-6">
    <PaymentReturn />

    <section>
      <h2 class="mb-2 text-lg font-medium">Current plan</h2>
      <PlanSummary />
    </section>

    <section>
      <div class="mb-2 flex flex-wrap items-center gap-4">
        <h2 class="flex-1 text-lg font-medium">Plans</h2>
        <ToggleGroup
          v-model="period"
          type="single"
          variant="outline"
          size="sm"
          aria-label="Billing period"
          data-test="period"
        >
          <ToggleGroupItem value="month">Monthly</ToggleGroupItem>
          <ToggleGroupItem value="year">Yearly</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <Card
          v-for="plan in plans.data.value ?? []"
          :key="plan.code"
          class="gap-2 py-4 shadow-none"
          :class="plan.code === current ? 'border-primary' : ''"
          data-test="plan-card"
        >
          <CardContent class="px-4">
            <div class="flex items-center">
              <div class="flex-1 text-lg font-medium">{{ plan.name }}</div>
              <Badge v-if="plan.code === current">Your plan</Badge>
            </div>
            <div class="text-base" data-test="plan-price">
              <template v-if="price(plan) === null">Not sold per {{ period }}</template>
              <template v-else>
                {{ formatPrice(price(plan)!) }}
                <span v-if="price(plan)" class="text-muted-foreground text-sm">
                  / {{ period }}
                </span>
              </template>
            </div>
          </CardContent>
          <ul class="text-sm">
            <li
              v-for="(value, key) in plan.limits"
              :key="key"
              class="flex items-center justify-between px-4 py-1"
            >
              <span>{{ LIMIT_LABELS[key] ?? key }}</span>
              <span>{{ value ?? 'Unlimited' }}</span>
            </li>
          </ul>
          <div v-if="buyable(plan)" class="px-4 pt-2">
            <LoadingButton
              class="w-full"
              :loading="checkout.isPending.value && starting === plan.code"
              :disabled="!isAdmin || unavailable || blockedBy(plan) !== null"
              data-test="upgrade"
              @click="pay(plan)"
            >
              {{
                plan.code === current && entitlements.data.value?.plan_until ? 'Renew' : 'Upgrade'
              }}
              for {{ formatPrice(price(plan)!) }}
            </LoadingButton>
            <p
              v-if="blockedBy(plan)"
              class="text-muted-foreground mt-1 text-xs"
              data-test="upgrade-blocked"
            >
              {{ blockedBy(plan) }}
            </p>
            <p
              v-else-if="!isAdmin"
              class="text-muted-foreground mt-1 text-xs"
              data-test="upgrade-admin"
            >
              Ask an owner or admin of this workspace to change the plan.
            </p>
          </div>
        </Card>
      </div>
      <Alert v-if="unavailable" class="mt-4" data-test="billing-note">
        <Info class="text-primary" />
        <AlertDescription>
          Paying online isn't available right now. To change your workspace's plan, contact ToloLink
          and we'll switch it for you.
        </AlertDescription>
      </Alert>
      <p class="text-muted-foreground mt-4 text-xs">
        You pay in birr on Chapa's page (Telebirr, bank or card). A payment covers one
        {{ period }}; you can renew in the last days of it, and the plan returns to Free when it
        ends, and your links, QR codes and pages keep working.
      </p>
    </section>

    <section v-if="isAdmin">
      <h2 class="mb-2 text-lg font-medium">Payments</h2>
      <PaymentHistory />
    </section>
  </div>
</template>

<script setup lang="ts">
import { Info } from '@lucide/vue';
import { computed, ref } from 'vue';

import { errorMessage } from '@/api/errors';
import type { Plan } from '@/api/types';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import LoadingButton from '@/components/LoadingButton.vue';
import { LIMIT_LABELS } from '@/features/billing/api';
import PaymentHistory from '@/features/billing/components/PaymentHistory.vue';
import PaymentReturn from '@/features/billing/components/PaymentReturn.vue';
import PlanSummary from '@/features/billing/components/PlanSummary.vue';
import { etbMinor, formatDate, formatPrice } from '@/features/billing/format';
import {
  useCheckout,
  useEntitlements,
  usePaymentMethods,
  usePlans,
  useSubscription,
} from '@/features/billing/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { notify } from '@/lib/dialogs';

const plans = usePlans();
const entitlements = useEntitlements();
const checkout = useCheckout();
const { can } = useCurrentWorkspace();
const isAdmin = computed(() => can('admin'));
const current = computed(() => entitlements.data.value?.plan ?? null);
const period = ref<'month' | 'year'>('month');
const starting = ref<string | null>(null);
const methods = usePaymentMethods();
/** No payment provider is configured on the server: nothing can be bought online. */
const unavailable = computed(() => methods.isSuccess.value && !methods.data.value?.length);

const price = (plan: Plan) => etbMinor(plan, period.value);
/** A plan with a birr price for this period (the free plan has none to pay). */
const buyable = (plan: Plan) => (price(plan) ?? 0) > 0;

/** Why paying for this plan is not possible now: another plan is still running. */
const subscription = useSubscription(() => isAdmin.value);

function blockedBy(plan: Plan): string | null {
  const e = entitlements.data.value;
  const sub = subscription.data.value;
  if (e?.plan_until && e.plan === plan.code && sub && sub.interval !== period.value) {
    // authkit renews the subscription as it was bought; another period starts after it ends.
    return `This plan is paid ${sub.interval === 'year' ? 'yearly' : 'monthly'}. Switch the period above back to renew it.`;
  }
  if (!e?.plan_until || e.plan === plan.code) return null;
  const running = plans.data.value?.find((p) => p.code === e.plan)?.name ?? e.plan;
  return `Your ${running} plan runs until ${formatDate(e.plan_until)}. You can choose ${plan.name} after it ends.`;
}

function pay(plan: Plan) {
  starting.value = plan.code;
  checkout.mutate(
    { plan: plan.code, interval: period.value },
    {
      // Chapa's page; it sends the customer back here with ?payment=return.
      onSuccess: (started) => window.location.assign(started.url),
      onError: (err) => notify({ type: 'negative', message: errorMessage(err) }),
    },
  );
}
</script>
