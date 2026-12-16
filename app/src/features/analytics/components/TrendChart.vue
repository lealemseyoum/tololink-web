<template>
  <div>
    <div class="mb-2 flex flex-wrap items-center gap-3">
      <div class="flex-1 font-medium">{{ title }}</div>
      <!-- Series identity: a legend, not colour alone. -->
      <div class="flex items-center gap-4 text-xs">
        <span v-for="s in series" :key="s.key" class="flex items-center">
          <span
            class="mr-1.5 inline-flex h-0.75 w-3 rounded-sm"
            :style="{ background: s.color }"
          />{{ s.label }}
        </span>
      </div>
      <ButtonToggle v-model="interval" :options="intervalOptions" />
    </div>
    <div v-if="!points.length && !loading" class="text-muted-foreground p-12 text-center">
      No data for this period.
    </div>
    <div v-else class="h-75">
      <v-chart
        class="size-full"
        :option="option"
        :loading="loading"
        autoresize
        :aria-label="`${series.map((s) => s.label).join(' and ')} over time`"
      />
    </div>
    <Collapsible>
      <CollapsibleTrigger class="text-muted-foreground flex items-center gap-1 py-1 text-xs">
        <ChevronDown class="size-3" /> Show as table
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Table data-test="trend-table">
          <TableHeader>
            <TableRow>
              <TableHead>Period</TableHead>
              <TableHead v-for="s in series" :key="s.key" class="text-right">{{
                s.label
              }}</TableHead>
              <TableHead class="text-right">Unique visitors</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow v-for="p in points" :key="p.start">
              <TableCell>{{ bucketLabel(p.start, interval) }}</TableCell>
              <TableCell v-for="s in series" :key="s.key" class="text-right">
                {{ formatCount(value(p, s.key)) }}
              </TableCell>
              <TableCell class="text-right">{{ formatCount(p.unique_visitors) }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CollapsibleContent>
    </Collapsible>
  </div>
</template>

<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';

import ButtonToggle from '@/components/ButtonToggle.vue';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { use } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { computed } from 'vue';
import VChart from 'vue-echarts';

import type { Interval } from '../filters';
import { bucketLabel, ENGAGEMENT_SERIES, formatCount, type TrendSeries } from '../rows';

use([LineChart, GridComponent, TooltipComponent, CanvasRenderer]);

/** A bucket: its local start and a number per series (plus unique visitors for the table). */
type Point = { start: string; unique_visitors: number };

/** A series' number in a point (0 when missing). */
const value = (p: Point, key: string) => Number((p as Record<string, unknown>)[key] ?? 0);

const props = withDefaults(
  defineProps<{ points: Point[]; loading: boolean; series?: TrendSeries[]; title?: string }>(),
  { series: () => ENGAGEMENT_SERIES, title: 'Engagements over time' },
);
const interval = defineModel<Interval>('interval', { required: true });

const intervalOptions = [
  { label: 'Hour', value: 'hour' },
  { label: 'Day', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
];

const option = computed(() => ({
  animation: false,
  grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
  tooltip: {
    trigger: 'axis',
    axisPointer: { type: 'line' },
    valueFormatter: (v: number) => formatCount(v),
  },
  xAxis: {
    type: 'category',
    data: props.points.map((p) => bucketLabel(p.start, interval.value)),
    axisLine: { lineStyle: { color: '#c8c7c2' } },
    axisTick: { show: false },
    axisLabel: { color: '#52514e', hideOverlap: true },
  },
  yAxis: {
    type: 'value',
    minInterval: 1,
    splitLine: { lineStyle: { color: '#ecebe7' } },
    axisLabel: { color: '#52514e' },
  },
  series: props.series.map((s) => ({
    name: s.label,
    type: 'line',
    data: props.points.map((p) => value(p, s.key)),
    showSymbol: props.points.length <= 31,
    symbolSize: 8,
    lineStyle: { width: 2, color: s.color },
    itemStyle: { color: s.color, borderColor: '#fff', borderWidth: 2 },
    emphasis: { focus: 'series' },
  })),
}));
</script>
