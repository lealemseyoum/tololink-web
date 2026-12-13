<template>
  <q-card flat bordered class="full-height" data-test="usage-card">
    <q-card-section class="row items-center">
      <div>
        <div class="text-subtitle1">Usage</div>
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
        <q-item-section>
          <q-item-label>
            {{ row.label }}
            <span v-if="row.hint" class="text-caption text-grey-7">{{ row.hint }}</span>
          </q-item-label>
          <q-linear-progress
            v-if="row.progress != null"
            :value="row.progress"
            :color="row.progress >= 1 ? 'negative' : row.progress >= 0.8 ? 'warning' : 'primary'"
            track-color="grey-3"
            rounded
            size="6px"
            class="q-mt-xs"
            :aria-label="`${row.label}: ${row.value}`"
          />
        </q-item-section>
        <q-item-section side top class="text-weight-medium text-grey-9">{{
          row.value
        }}</q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useEntitlements, usePlans, useUsage } from '@/features/billing/queries';

import { usageRows } from './home';

const { data, isLoading } = useEntitlements();
const plans = usePlans();
const usage = useUsage();
const rows = computed(() => usageRows(data.value, usage.data.value));
const planName = computed(() => {
  const code = data.value?.plan;
  if (!code) return 'No plan';
  return plans.data.value?.find((p) => p.code === code)?.name ?? code;
});
</script>
