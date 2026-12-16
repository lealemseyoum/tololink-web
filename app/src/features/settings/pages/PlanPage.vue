<template>
  <div class="grid gap-6">
    <section>
      <h2 class="mb-2 text-lg font-medium">Current plan</h2>
      <PlanSummary />
    </section>

    <section>
      <h2 class="mb-2 text-lg font-medium">Plans</h2>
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
            <div v-for="price in monthly(plan)" :key="price.currency" class="text-base">
              {{ formatPrice(price.amount_minor, price.currency) }} / month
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
        </Card>
      </div>
      <Alert class="mt-4" data-test="billing-note">
        <Info class="text-primary" />
        <AlertDescription>
          Paying online isn't available yet. To change your workspace's plan, contact ToloLink and
          we'll switch it for you.
        </AlertDescription>
      </Alert>
    </section>
  </div>
</template>

<script setup lang="ts">
import { Info } from '@lucide/vue';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { computed } from 'vue';

import type { Plan } from '@/api/types';
import { LIMIT_LABELS } from '@/features/billing/api';
import PlanSummary from '@/features/billing/components/PlanSummary.vue';
import { useEntitlements, usePlans } from '@/features/billing/queries';

const plans = usePlans();
const entitlements = useEntitlements();
const current = computed(() => entitlements.data.value?.plan ?? null);

function monthly(plan: Plan) {
  return plan.prices.filter((p) => p.billing_period === 'month');
}

function formatPrice(minor: number, currency: string): string {
  if (minor === 0) return 'Free';
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}
</script>
