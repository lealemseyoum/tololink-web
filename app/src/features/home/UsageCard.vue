<template>
  <q-card flat bordered class="full-height" data-test="usage-card">
    <q-card-section class="row items-center">
      <div>
        <div class="text-subtitle1">Your plan</div>
        <q-skeleton v-if="isLoading" type="text" width="80px" />
        <div v-else class="text-caption text-grey-7" data-test="plan-name">{{ planName }}</div>
      </div>
      <q-space />
      <q-btn
        flat
        dense
        no-caps
        color="primary"
        label="View plans"
        :to="{ name: 'settings-plan' }"
      />
    </q-card-section>
    <q-list separator>
      <q-item v-for="row in rows" :key="row.key" :data-test="`usage-${row.key}`">
        <q-item-section>{{ row.label }}</q-item-section>
        <q-item-section side class="text-weight-medium text-grey-9">{{ row.value }}</q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useEntitlements, usePlans } from '@/features/billing/queries';

import { usageRows } from './home';

const { data, isLoading } = useEntitlements();
const plans = usePlans();
const rows = computed(() => usageRows(data.value));
const planName = computed(() => {
  const code = data.value?.plan;
  if (!code) return 'No plan';
  return plans.data.value?.find((p) => p.code === code)?.name ?? code;
});
</script>
