<template>
  <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
    <Card
      v-for="t in tiles"
      :key="t.key"
      class="gap-1 py-4 shadow-none"
      :data-test="`kpi-${t.key}`"
    >
      <CardContent class="px-4">
        <div class="text-muted-foreground text-xs">{{ t.label }}</div>
        <Skeleton v-if="loading && !report" class="mt-1 h-9 w-1/2" />
        <div v-else class="text-3xl font-medium" data-test="kpi-value">
          {{ formatCount(report?.totals[t.key] ?? 0) }}
        </div>
        <div
          v-if="change(t.key)"
          class="text-muted-foreground flex items-center gap-1 text-xs"
          data-test="kpi-change"
        >
          <ArrowUp v-if="(report?.change?.[t.key] ?? 0) >= 0" class="size-3" />
          <ArrowDown v-else class="size-3" />
          {{ change(t.key) }} vs previous {{ report?.period.days }} days
        </div>
      </CardContent>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { ArrowDown, ArrowUp } from '@lucide/vue';

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { Report } from '@/api/types';

import { formatChange, formatCount, type Counts } from '../rows';

const props = defineProps<{ report: Report | undefined; loading: boolean }>();

const tiles: { key: keyof Counts; label: string }[] = [
  { key: 'total', label: 'Engagements' },
  { key: 'clicks', label: 'Clicks' },
  { key: 'scans', label: 'QR scans' },
  { key: 'unique_visitors', label: 'Unique visitors' },
];

function change(key: keyof Counts): string {
  return formatChange(props.report?.change?.[key]);
}
</script>
