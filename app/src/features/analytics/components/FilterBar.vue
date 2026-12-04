<template>
  <div class="row q-col-gutter-sm items-center">
    <div class="col-auto">
      <q-btn-toggle
        :model-value="model.period"
        :options="periodOptions"
        no-caps
        unelevated
        toggle-color="primary"
        color="white"
        text-color="grey-9"
        class="period-toggle"
        data-test="period"
        @update:model-value="setPeriod"
      />
    </div>
    <div v-if="model.period === 'custom'" class="col-auto">
      <q-input
        :model-value="rangeText"
        outlined
        dense
        readonly
        label="Dates"
        style="min-width: 220px"
      >
        <template #append>
          <q-icon name="event" class="cursor-pointer">
            <q-popup-proxy cover>
              <q-date
                :model-value="range"
                range
                mask="YYYY-MM-DD"
                :options="notFuture"
                @update:model-value="setRange"
              >
                <div class="row justify-end">
                  <q-btn v-close-popup flat label="Done" color="primary" />
                </div>
              </q-date>
            </q-popup-proxy>
          </q-icon>
        </template>
      </q-input>
    </div>
    <div class="col-auto">
      <q-select
        :model-value="model.channel"
        :options="channelOptions"
        emit-value
        map-options
        outlined
        dense
        label="Source"
        style="min-width: 150px"
        @update:model-value="update({ channel: $event })"
      />
    </div>
    <div class="col-auto">
      <q-select
        :model-value="model.deviceType"
        :options="deviceOptions"
        emit-value
        map-options
        outlined
        dense
        clearable
        label="Device"
        style="min-width: 130px"
        @update:model-value="update({ deviceType: $event ?? null })"
      />
    </div>
    <div class="col-auto">
      <q-input
        :model-value="model.tag ?? ''"
        outlined
        dense
        clearable
        debounce="400"
        label="Tag"
        maxlength="50"
        style="width: 140px"
        @update:model-value="update({ tag: (($event as string | null) ?? '').trim() || null })"
      />
    </div>
    <div class="col-auto">
      <q-toggle
        :model-value="model.includeBots"
        label="Include bots"
        @update:model-value="update({ includeBots: $event })"
      />
    </div>
    <div class="col-12 row q-gutter-xs">
      <q-chip
        v-if="model.linkId"
        removable
        icon="link"
        data-test="link-scope"
        @remove="update({ linkId: null })"
      >
        {{ linkLabel ?? `Link #${model.linkId}` }}
      </q-chip>
      <q-chip v-if="model.country" removable icon="public" @remove="update({ country: null })">
        {{ countryName(model.country) }}
      </q-chip>
      <q-chip
        v-if="model.campaignId"
        removable
        icon="campaign"
        @remove="update({ campaignId: null })"
        >Campaign</q-chip
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import type { Period, ReportFilters } from '../filters';
import { countryName } from '../rows';

const model = defineModel<ReportFilters>({ required: true });
defineProps<{ linkLabel?: string | null }>();

const periodOptions = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: '90 days', value: '90d' },
  { label: 'Custom', value: 'custom' },
];
const channelOptions = [
  { label: 'Clicks + scans', value: null },
  { label: 'Clicks only', value: 'click' },
  { label: 'QR scans only', value: 'scan' },
];
const deviceOptions = [
  { label: 'Mobile', value: 'mobile' },
  { label: 'Desktop', value: 'desktop' },
  { label: 'Tablet', value: 'tablet' },
  { label: 'Other', value: 'other' },
];

function update(patch: Partial<ReportFilters>) {
  model.value = { ...model.value, ...patch };
}

function isoDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function setPeriod(period: Period) {
  if (period !== 'custom') return update({ period, start: null, end: null });
  const end = new Date();
  const start = new Date(end.getTime() - 13 * 86_400_000);
  update({
    period,
    start: model.value.start ?? isoDay(start),
    end: model.value.end ?? isoDay(end),
  });
}

const range = computed(() =>
  model.value.start && model.value.end ? { from: model.value.start, to: model.value.end } : null,
);
const rangeText = computed(() =>
  model.value.start ? `${model.value.start} – ${model.value.end}` : '',
);
const today = isoDay(new Date()).replace(/-/g, '/');
const notFuture = (d: string) => d <= today;

function setRange(value: { from: string; to: string } | string | null) {
  if (!value) return;
  const r = typeof value === 'string' ? { from: value, to: value } : value;
  update({ start: r.from, end: r.to });
}
</script>

<style scoped>
.period-toggle {
  border: 1px solid rgba(0, 0, 0, 0.24);
}
</style>
