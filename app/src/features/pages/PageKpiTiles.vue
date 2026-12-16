<template>
  <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
    <Card
      v-for="t in pageTiles(report)"
      :key="t.key"
      class="gap-1 py-4 shadow-none"
      :data-test="`kpi-${t.key}`"
    >
      <CardContent class="px-4">
        <div class="text-muted-foreground text-xs">{{ t.label }}</div>
        <Skeleton v-if="!report" class="mt-1 h-9 w-1/2" />
        <div v-else class="text-3xl font-medium" data-test="kpi-value">{{ t.value }}</div>
        <div
          v-if="t.change"
          class="text-muted-foreground flex items-center gap-1 text-xs"
          data-test="kpi-change"
        >
          <ArrowUp v-if="t.up" class="size-3" /><ArrowDown v-else class="size-3" />
          {{ t.change }} vs previous {{ report?.period.days }} days
        </div>
      </CardContent>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ArrowDown, ArrowUp } from '@lucide/vue';

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { PageReport } from '@/api/types';

import { pageTiles } from './analytics';

defineProps<{ report: PageReport | undefined }>();
</script>
