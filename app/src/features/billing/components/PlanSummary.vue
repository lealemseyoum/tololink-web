<template>
  <q-card flat bordered>
    <q-card-section>
      <div class="text-subtitle2 text-grey-7">Plan</div>
      <q-skeleton v-if="isLoading" type="text" width="40%" />
      <div v-else class="text-h6" data-test="plan-name">{{ planName }}</div>
    </q-card-section>
    <q-list v-if="data" dense>
      <q-item v-for="(value, key) in data.limits" :key="key">
        <q-item-section>{{ LIMIT_LABELS[key] ?? key }}</q-item-section>
        <q-item-section side>{{ value ?? 'Unlimited' }}</q-item-section>
      </q-item>
      <q-item v-for="(on, key) in data.capabilities" :key="key">
        <q-item-section>{{ CAPABILITY_LABELS[key] ?? key }}</q-item-section>
        <q-item-section side>
          <q-icon :name="on ? 'check' : 'close'" :color="on ? 'positive' : 'grey-5'" />
        </q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { CAPABILITY_LABELS, LIMIT_LABELS } from '../api';
import { useEntitlements, usePlans } from '../queries';

const { data, isLoading } = useEntitlements();
const plans = usePlans();
const planName = computed(() => {
  const code = data.value?.plan;
  if (!code) return 'No plan';
  return plans.data.value?.find((p) => p.code === code)?.name ?? code;
});
</script>
