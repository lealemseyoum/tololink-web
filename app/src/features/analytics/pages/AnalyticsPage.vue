<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h5">Analytics</div>
      <q-space />
      <ExportMenu :filters="filters" />
    </div>

    <FilterBar v-model="filters" :link-label="linkLabel" class="q-mb-md" />

    <q-banner
      v-if="overview.data.value?.period.truncated"
      rounded
      class="bg-amber-1 q-mb-md"
      data-test="truncated"
    >
      <template #avatar><q-icon name="history" /></template>
      Your plan keeps {{ historyDays }} days of analytics, so this report starts on
      {{ overview.data.value.period.start }}.
    </q-banner>
    <q-banner v-if="error" rounded class="bg-red-1 text-negative q-mb-md">{{ error }}</q-banner>

    <KpiTiles :report="overview.data.value" :loading="overview.isLoading.value" class="q-mb-md" />

    <q-tabs
      v-model="tab"
      align="left"
      dense
      no-caps
      active-color="primary"
      indicator-color="primary"
      class="q-mb-md"
      data-test="tabs"
    >
      <q-tab name="traffic" label="Traffic" />
      <q-tab name="geography" label="Locations" />
      <q-tab name="devices" label="Devices" />
      <q-tab name="utm" label="UTM" />
    </q-tabs>

    <div v-if="tab === 'traffic'" class="row q-col-gutter-md">
      <div class="col-12">
        <q-card flat bordered>
          <q-card-section>
            <TrendChart
              v-model:interval="interval"
              :points="trend(traffic.data.value)"
              :loading="traffic.isFetching.value"
            />
          </q-card-section>
        </q-card>
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Top links"
          test-id="links"
          :rows="rows(traffic.data.value, 'links')"
          :loading="traffic.isLoading.value"
          :label="linkRowLabel"
        >
          <template #label="{ row }">
            <a
              v-if="!row.deleted && !filters.linkId"
              href="#"
              class="text-primary"
              @click.prevent="scopeToLink(row)"
              >{{ linkRowLabel(row) }}</a
            >
            <span v-else>{{ linkRowLabel(row) }}</span>
          </template>
        </BreakdownCard>
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Referrers"
          test-id="referrers"
          :rows="rows(traffic.data.value, 'referrers')"
          :loading="traffic.isLoading.value"
          :label="referrerLabel"
        />
      </div>
    </div>

    <div v-else-if="tab === 'geography'" class="row q-col-gutter-md">
      <div class="col-12 col-md-4">
        <BreakdownCard
          title="Countries"
          test-id="countries"
          :rows="rows(geography.data.value, 'countries')"
          :loading="geography.isLoading.value"
          :label="(r) => countryName(r.value as string | null)"
        >
          <template #label="{ row }">
            <a
              v-if="row.value && !filters.country"
              href="#"
              class="text-primary"
              @click.prevent="filters = { ...filters, country: String(row.value) }"
              >{{ countryName(row.value as string) }}</a
            >
            <span v-else>{{ countryName(row.value as string | null) }}</span>
          </template>
        </BreakdownCard>
      </div>
      <div class="col-12 col-md-4">
        <BreakdownCard
          title="Regions"
          test-id="regions"
          :rows="rows(geography.data.value, 'regions')"
          :loading="geography.isLoading.value"
          :label="(r) => placeLabel(r)"
        />
      </div>
      <div class="col-12 col-md-4">
        <BreakdownCard
          title="Cities"
          test-id="cities"
          :rows="rows(geography.data.value, 'cities')"
          :loading="geography.isLoading.value"
          :label="(r) => placeLabel(r)"
        />
      </div>
    </div>

    <div v-else-if="tab === 'devices'" class="row q-col-gutter-md">
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Device types"
          test-id="device-types"
          :rows="rows(devices.data.value, 'device_types')"
          :loading="devices.isLoading.value"
          :label="deviceLabel"
        />
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Operating systems"
          test-id="os"
          :rows="rows(devices.data.value, 'operating_systems')"
          :loading="devices.isLoading.value"
        />
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Browsers"
          test-id="browsers"
          :rows="rows(devices.data.value, 'browsers')"
          :loading="devices.isLoading.value"
        />
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Languages"
          test-id="languages"
          :rows="rows(devices.data.value, 'languages')"
          :loading="devices.isLoading.value"
          :label="(r) => languageName(r.value as string | null)"
        />
      </div>
    </div>

    <div v-else class="row q-col-gutter-md">
      <div v-for="s in UTM_SECTIONS" :key="s.key" class="col-12 col-md-6">
        <BreakdownCard
          :title="s.title"
          :test-id="`utm-${s.key}`"
          :rows="rows(utm.data.value, s.key)"
          :loading="utm.isLoading.value"
          :label="(r) => (r.value === null ? 'Not set' : String(r.value))"
        />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import { useEntitlements } from '@/features/billing/queries';
import { useLink } from '@/features/links/queries';
import { displayUrl } from '@/shared/format';

import BreakdownCard from '../components/BreakdownCard.vue';
import ExportMenu from '../components/ExportMenu.vue';
import FilterBar from '../components/FilterBar.vue';
import KpiTiles from '../components/KpiTiles.vue';
import TrendChart from '../components/TrendChart.vue';
import {
  defaultInterval,
  filtersFromQuery,
  filtersToQuery,
  type Interval,
  type ReportFilters,
} from '../filters';
import { useReport } from '../queries';
import { countryName, languageName, rows, trend, type BreakdownRow } from '../rows';

const route = useRoute();
const router = useRouter();

const filters = computed<ReportFilters>({
  get: () => filtersFromQuery(route.query),
  set: (f) =>
    void router.replace({
      query: { ...filtersToQuery(f), ...(tab.value !== 'traffic' ? { tab: tab.value } : {}) },
    }),
});

type Tab = 'traffic' | 'geography' | 'devices' | 'utm';
const TABS: Tab[] = ['traffic', 'geography', 'devices', 'utm'];
const tab = computed<Tab>({
  get: () => (TABS.includes(route.query.tab as Tab) ? (route.query.tab as Tab) : 'traffic'),
  set: (t) =>
    void router.replace({ query: { ...route.query, tab: t === 'traffic' ? undefined : t } }),
});

const interval = ref<Interval>(defaultInterval(filters.value));
watch(
  () => [filters.value.period, filters.value.start, filters.value.end],
  () => (interval.value = defaultInterval(filters.value)),
);

const overview = useReport('overview', filters);
const traffic = useReport(
  'traffic',
  filters,
  () => ({ interval: interval.value, limit: 50 }),
  () => tab.value === 'traffic',
);
const geography = useReport('geography', filters, { limit: 50 }, () => tab.value === 'geography');
const devices = useReport('devices', filters, { limit: 20 }, () => tab.value === 'devices');
const utm = useReport('utm', filters, { limit: 20 }, () => tab.value === 'utm');

const error = computed(() => {
  const failed = [overview, traffic, geography, devices, utm].find((q) => q.isError.value);
  return failed ? errorMessage(failed.error.value) : '';
});

const entitlements = useEntitlements();
const historyDays = computed(() => entitlements.data.value?.limits['analytics.history_days']);

const link = useLink(() => filters.value.linkId);
const linkLabel = computed(() => {
  if (!filters.value.linkId || !link.data.value) return null;
  return link.data.value.title || displayUrl(link.data.value.short_url);
});

const UTM_SECTIONS = [
  { key: 'source', title: 'Sources' },
  { key: 'medium', title: 'Mediums' },
  { key: 'campaign', title: 'Campaigns' },
  { key: 'term', title: 'Terms' },
  { key: 'content', title: 'Content' },
];

function linkRowLabel(row: BreakdownRow): string {
  if (row.deleted) return `Deleted link #${String(row.value)}`;
  return row.title || (row.short_url ? displayUrl(row.short_url) : `Link #${String(row.value)}`);
}

function referrerLabel(row: BreakdownRow): string {
  return row.value === null ? 'Direct or unknown' : String(row.value);
}

function deviceLabel(row: BreakdownRow): string {
  const v = row.value === null ? 'Unknown' : String(row.value);
  return v.charAt(0).toUpperCase() + v.slice(1);
}

function placeLabel(row: BreakdownRow): string {
  const name = row.value === null ? 'Unknown' : String(row.value);
  const parts = [name, row.region, row.country ? countryName(row.country) : null].filter(Boolean);
  return [...new Set(parts)].join(', ');
}

function scopeToLink(row: BreakdownRow) {
  filters.value = { ...filters.value, linkId: Number(row.value) };
}
</script>
