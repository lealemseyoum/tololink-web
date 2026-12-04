<template>
  <div class="q-gutter-y-lg">
    <section>
      <div class="text-h6 q-mb-sm">Current plan</div>
      <PlanSummary />
    </section>

    <section>
      <div class="text-h6 q-mb-sm">Plans</div>
      <div class="row q-col-gutter-md">
        <div v-for="plan in plans.data.value ?? []" :key="plan.code" class="col-12 col-sm-6">
          <q-card
            flat
            bordered
            :class="plan.code === current ? 'current-plan' : ''"
            data-test="plan-card"
          >
            <q-card-section>
              <div class="row items-center">
                <div class="text-h6">{{ plan.name }}</div>
                <q-space />
                <q-badge v-if="plan.code === current" color="primary" label="Your plan" />
              </div>
              <div v-for="price in monthly(plan)" :key="price.currency" class="text-subtitle1">
                {{ formatPrice(price.amount_minor, price.currency) }} / month
              </div>
            </q-card-section>
            <q-list dense>
              <q-item v-for="(value, key) in plan.limits" :key="key">
                <q-item-section>{{ LIMIT_LABELS[key] ?? key }}</q-item-section>
                <q-item-section side>{{ value ?? 'Unlimited' }}</q-item-section>
              </q-item>
            </q-list>
          </q-card>
        </div>
      </div>
      <q-banner rounded class="bg-blue-1 q-mt-md" data-test="billing-note">
        <template #avatar><q-icon name="info" color="primary" /></template>
        Paying online isn't available yet. To change your workspace's plan, contact ToloLink and
        we'll switch it for you.
      </q-banner>
    </section>
  </div>
</template>

<script setup lang="ts">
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

<style scoped>
.current-plan {
  border-color: var(--q-primary);
}
</style>
