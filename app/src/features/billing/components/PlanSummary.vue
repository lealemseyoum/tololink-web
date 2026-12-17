<template>
  <Card class="gap-2 py-4 shadow-none">
    <div class="px-4">
      <div class="text-muted-foreground text-sm font-medium">Plan</div>
      <Skeleton v-if="isLoading" class="h-5 w-2/5" />
      <div v-else class="text-lg font-medium" data-test="plan-name">{{ planName }}</div>
      <div v-if="data?.plan_until" class="text-muted-foreground text-sm" data-test="plan-until">
        Runs until {{ formatDate(data.plan_until) }}
      </div>
    </div>
    <ul v-if="data" class="text-sm">
      <li
        v-for="(value, key) in data.limits"
        :key="key"
        class="flex items-center justify-between px-4 py-1"
      >
        <span>{{ LIMIT_LABELS[key] ?? key }}</span>
        <span>{{ value ?? 'Unlimited' }}</span>
      </li>
      <li
        v-for="(on, key) in data.capabilities"
        :key="key"
        class="flex items-center justify-between px-4 py-1"
      >
        <span>{{ CAPABILITY_LABELS[key] ?? key }}</span>
        <Check v-if="on" class="text-success size-4" />
        <X v-else class="text-muted-foreground size-4" />
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { Check, X } from '@lucide/vue';

import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { computed } from 'vue';

import { CAPABILITY_LABELS, LIMIT_LABELS } from '../api';
import { formatDate } from '../format';
import { useEntitlements, usePlans } from '../queries';

const { data, isLoading } = useEntitlements();
const plans = usePlans();
const planName = computed(() => {
  const code = data.value?.plan;
  if (!code) return 'No plan';
  return plans.data.value?.find((p) => p.code === code)?.name ?? code;
});
</script>
