<template>
  <div class="row q-col-gutter-md">
    <div v-for="t in tiles" :key="t.key" class="col-6 col-md-3">
      <q-card flat bordered class="full-height" :data-test="`kpi-${t.key}`">
        <q-card-section>
          <div class="text-caption text-grey-8">{{ t.label }}</div>
          <q-skeleton v-if="loading && !report" type="text" width="50%" class="text-h4" />
          <div v-else class="text-h4 text-weight-medium" data-test="kpi-value">
            {{ formatCount(report?.totals[t.key] ?? 0) }}
          </div>
          <div v-if="change(t.key)" class="text-caption text-grey-8" data-test="kpi-change">
            <q-icon
              :name="(report?.change?.[t.key] ?? 0) >= 0 ? 'arrow_upward' : 'arrow_downward'"
            />
            {{ change(t.key) }} vs previous {{ report?.period.days }} days
          </div>
        </q-card-section>
      </q-card>
    </div>
  </div>
</template>

<script setup lang="ts">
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
