<template>
  <Card class="h-full gap-0 py-0 shadow-none" data-test="usage-card">
    <div class="flex items-center justify-between p-4">
      <div>
        <div class="font-medium">Usage</div>
        <Skeleton v-if="isLoading" class="h-4 w-20" />
        <div v-else class="text-muted-foreground text-xs" data-test="plan-name">{{ planName }}</div>
      </div>
      <Button as-child variant="ghost" size="sm" class="text-primary">
        <router-link :to="{ name: 'settings-plan' }">View plans</router-link>
      </Button>
    </div>
    <ul class="divide-y border-t">
      <li
        v-for="row in rows"
        :key="row.key"
        class="flex items-start gap-2 p-4"
        :data-test="`usage-${row.key}`"
      >
        <div class="min-w-0 flex-1">
          <div>
            {{ row.label }}
            <span v-if="row.hint" class="text-muted-foreground text-xs">{{ row.hint }}</span>
          </div>
          <Progress
            v-if="row.progress != null"
            :model-value="row.progress * 100"
            class="bg-muted mt-1 h-1.5"
            :class="
              row.progress >= 1
                ? '[&>[data-slot=progress-indicator]]:bg-destructive'
                : row.progress >= 0.8
                  ? '[&>[data-slot=progress-indicator]]:bg-warning'
                  : ''
            "
            :aria-label="`${row.label}: ${row.value}`"
          />
        </div>
        <div class="font-medium">{{ row.value }}</div>
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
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
