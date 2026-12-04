<template>
  <q-card flat bordered class="full-height" :data-test="`breakdown-${testId}`">
    <q-card-section class="q-pb-sm">
      <div class="text-subtitle1">{{ title }}</div>
    </q-card-section>
    <q-card-section class="q-pt-none">
      <template v-if="loading && !rows.length">
        <q-skeleton v-for="n in 4" :key="n" type="text" class="q-mb-xs" />
      </template>
      <div v-else-if="!rows.length" class="text-grey-7 q-py-md">No data for this period.</div>
      <table v-else class="breakdown full-width">
        <thead class="sr-only-head">
          <tr>
            <th>{{ title }}</th>
            <th>{{ measureLabel }}</th>
            <th>Share</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in shown" :key="i" data-test="breakdown-row">
            <td class="label-cell">
              <div class="ellipsis" :title="label(row)">
                <slot name="label" :row="row">{{ label(row) }}</slot>
              </div>
              <div class="bar-track">
                <div class="bar" :style="{ width: `${(100 * measure(row)) / max}%` }" />
              </div>
            </td>
            <td class="text-right value-cell">{{ formatCount(measure(row)) }}</td>
            <td class="text-right share-cell text-grey-8">{{ share(row) }}</td>
          </tr>
        </tbody>
      </table>
      <q-btn
        v-if="rows.length > initial"
        flat
        dense
        no-caps
        color="primary"
        class="q-mt-sm"
        :label="expanded ? 'Show fewer' : `Show all ${rows.length}`"
        @click="expanded = !expanded"
      />
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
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

<style scoped>
.breakdown {
  border-collapse: collapse;
}
.breakdown td {
  padding: 4px 0;
  vertical-align: top;
}
.label-cell {
  width: 100%;
  max-width: 0;
  padding-right: 12px !important;
}
.value-cell {
  padding-left: 8px !important;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.share-cell {
  padding-left: 12px !important;
  white-space: nowrap;
  width: 3.5em;
  font-variant-numeric: tabular-nums;
}
.bar-track {
  height: 6px;
  margin-top: 3px;
}
.bar {
  height: 6px;
  min-width: 2px;
  border-radius: 0 4px 4px 0;
  background: #2a78d6;
}
.sr-only-head {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
</style>
