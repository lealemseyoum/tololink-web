<template>
  <div>
    <div class="row items-center q-mb-sm">
      <div class="text-subtitle1">{{ title }}</div>
      <q-space />
      <!-- Series identity: a legend, not colour alone. -->
      <div class="row items-center q-gutter-md text-caption text-grey-9 q-mr-md">
        <span v-for="s in series" :key="s.key" class="row items-center no-wrap">
          <span class="legend-swatch" :style="{ background: s.color }" />{{ s.label }}
        </span>
      </div>
      <q-btn-toggle
        v-model="interval"
        :options="intervalOptions"
        dense
        flat
        no-caps
        toggle-color="primary"
      />
    </div>
    <div v-if="!points.length && !loading" class="text-grey-7 text-center q-pa-xl">
      No data for this period.
    </div>
    <v-chart
      v-else
      class="trend-chart"
      :option="option"
      :loading="loading"
      autoresize
      :aria-label="`${series.map((s) => s.label).join(' and ')} over time`"
    />
    <q-expansion-item dense label="Show as table" header-class="text-caption text-grey-8 q-px-none">
      <q-markup-table flat dense separator="horizontal" data-test="trend-table">
        <thead>
          <tr>
            <th class="text-left">Period</th>
            <th v-for="s in series" :key="s.key" class="text-right">{{ s.label }}</th>
            <th class="text-right">Unique visitors</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in points" :key="p.start">
            <td>{{ bucketLabel(p.start, interval) }}</td>
            <td v-for="s in series" :key="s.key" class="text-right">
              {{ formatCount(value(p, s.key)) }}
            </td>
            <td class="text-right">{{ formatCount(p.unique_visitors) }}</td>
          </tr>
        </tbody>
      </q-markup-table>
    </q-expansion-item>
  </div>
</template>

<script setup lang="ts">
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

<style scoped>
.trend-chart {
  height: 300px;
}
.legend-swatch {
  display: inline-block;
  width: 12px;
  height: 3px;
  border-radius: 2px;
  margin-right: 6px;
}
</style>
