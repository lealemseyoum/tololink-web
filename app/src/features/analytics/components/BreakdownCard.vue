<template>
  <Card class="h-full gap-2 py-4 shadow-none" :data-test="`breakdown-${testId}`">
    <CardHeader class="px-4">
      <CardTitle class="text-base font-medium">{{ title }}</CardTitle>
    </CardHeader>
    <CardContent class="px-4">
      <template v-if="loading && !rows.length">
        <Skeleton v-for="n in 4" :key="n" class="mb-1 h-4 w-full" />
      </template>
      <div v-else-if="!rows.length" class="text-muted-foreground py-4">
        No data for this period.
      </div>
      <table v-else class="w-full border-collapse">
        <thead class="sr-only">
          <tr>
            <th>{{ title }}</th>
            <th>{{ measureLabel }}</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in shown" :key="i" data-test="breakdown-row">
            <td class="w-full max-w-0 py-1 pr-3 align-top">
              <div class="truncate" :title="label(row)">
                <slot name="label" :row="row">{{ label(row) }}</slot>
              </div>
              <div class="mt-0.5 h-1.5">
                <div
                  class="bg-primary h-1.5 min-w-0.5 rounded-r"
                  :style="{ width: `${(100 * measure(row)) / max}%` }"
                />
              </div>
            </td>
            <td class="py-1 pl-2 text-right align-top tabular-nums whitespace-nowrap">
              {{ formatCount(measure(row)) }}
            </td>
            <td
              class="text-muted-foreground w-14 py-1 pl-3 text-right align-top tabular-nums whitespace-nowrap"
            >
              {{ share(row) }}
            </td>
          </tr>
        </tbody>
      </table>
      <Button
        v-if="rows.length > initial"
        variant="ghost"
        size="sm"
        class="text-primary mt-2"
        @click="expanded = !expanded"
      >
        {{ expanded ? 'Show fewer' : `Show all ${rows.length}` }}
      </Button>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { computed, ref } from 'vue';

import { formatCount, type BreakdownRow } from '../rows';

const props = withDefaults(
  defineProps<{
    title: string;
    rows: BreakdownRow[];
    loading?: boolean;
    label?: (row: BreakdownRow) => string;
    measureLabel?: string;
    initial?: number;
    testId?: string;
  }>(),
  {
    loading: false,
    label: (row: BreakdownRow) => (row.value === null ? 'Unknown' : String(row.value)),
    measureLabel: 'Engagements',
    initial: 8,
    testId: 'card',
  },
);

const expanded = ref(false);
const measure = (row: BreakdownRow) => row.total;
const shown = computed(() => (expanded.value ? props.rows : props.rows.slice(0, props.initial)));
const max = computed(() => Math.max(1, ...props.rows.map(measure)));
const sum = computed(() => props.rows.reduce((acc, r) => acc + measure(r), 0));
const share = (row: BreakdownRow) =>
  sum.value ? `${Math.round((100 * measure(row)) / sum.value)}%` : '';
</script>
