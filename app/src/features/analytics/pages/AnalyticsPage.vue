<template>
  <div class="p-4">
    <div class="mb-4 flex items-center">
      <h1 class="flex-1 text-2xl font-medium">Analytics</h1>
      <ExportMenu :filters="filters" />
    </div>

    <FilterBar v-model="filters" :link-label="linkLabel" class="mb-4" />

    <Alert v-if="overview.data.value?.period.truncated" class="mb-4" data-test="truncated">
      <History />
      <AlertDescription>
        Your plan keeps {{ historyDays }} days of analytics, so this report starts on
        {{ overview.data.value.period.start }}.
      </AlertDescription>
    </Alert>
    <Alert v-if="error" variant="destructive" class="mb-4">
      <AlertDescription>{{ error }}</AlertDescription>
    </Alert>

    <WeekInsights v-if="tab !== 'pages'" :filters="filters" />

    <KpiTiles :report="overview.data.value" :loading="overview.isLoading.value" class="mb-4" />

    <Tabs v-model="tab" class="mb-4">
      <TabsList data-test="tabs">
        <TabsTrigger value="traffic">Traffic</TabsTrigger>
        <TabsTrigger value="geography">Locations</TabsTrigger>
        <TabsTrigger value="devices">Devices</TabsTrigger>
        <TabsTrigger value="utm">UTM</TabsTrigger>
        <TabsTrigger value="pages">Pages</TabsTrigger>
      </TabsList>
    </Tabs>

    <div v-if="tab === 'traffic'" class="grid gap-4 md:grid-cols-2">
      <Card class="p-4 shadow-none md:col-span-2">
        <TrendChart
          v-model:interval="interval"
          :points="trend(traffic.data.value)"
          :loading="traffic.isFetching.value"
        />
      </Card>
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
      <BreakdownCard
        title="Referrers"
        test-id="referrers"
        :rows="rows(traffic.data.value, 'referrers')"
        :loading="traffic.isLoading.value"
        :label="referrerLabel"
      />
    </div>

    <div v-else-if="tab === 'geography'" class="grid gap-4 md:grid-cols-3">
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
      <BreakdownCard
        title="Regions"
        test-id="regions"
        :rows="rows(geography.data.value, 'regions')"
        :loading="geography.isLoading.value"
        :label="(r) => placeLabel(r)"
      />
      <BreakdownCard
        title="Cities"
        test-id="cities"
        :rows="rows(geography.data.value, 'cities')"
        :loading="geography.isLoading.value"
        :label="(r) => placeLabel(r)"
      />
    </div>

    <div v-else-if="tab === 'devices'" class="grid gap-4 md:grid-cols-2">
      <BreakdownCard
        title="Device types"
        test-id="device-types"
        :rows="rows(devices.data.value, 'device_types')"
        :loading="devices.isLoading.value"
        :label="deviceLabel"
      />
      <BreakdownCard
        title="Operating systems"
        test-id="os"
        :rows="rows(devices.data.value, 'operating_systems')"
        :loading="devices.isLoading.value"
      />
      <BreakdownCard
        title="Browsers"
        test-id="browsers"
        :rows="rows(devices.data.value, 'browsers')"
        :loading="devices.isLoading.value"
      />
      <BreakdownCard
        title="Languages"
        test-id="languages"
        :rows="rows(devices.data.value, 'languages')"
        :loading="devices.isLoading.value"
        :label="(r) => languageName(r.value as string | null)"
      />
      <BreakdownCard
        title="Destination served"
        test-id="destinations"
        :rows="rows(devices.data.value, 'destinations')"
        :loading="devices.isLoading.value"
        :label="destinationLabel"
      />
    </div>

    <PagesSummary v-else-if="tab === 'pages'" :filters="filters" />

    <div v-else class="grid gap-4 md:grid-cols-2">
      <template v-for="s in utmSections" :key="s.key">
        <BreakdownCard
          :title="s.title"
          :test-id="`utm-${s.key}`"
          :rows="rows(utm.data.value, s.key)"
          :loading="utm.isLoading.value"
          :label="(r) => (r.value === null ? 'Not set' : String(r.value))"
        />
      </template>
      <BreakdownCard
        title="Custom parameters"
        test-id="utm-params"
        :rows="rows(utm.data.value, 'params')"
        :loading="utm.isLoading.value"
        :label="paramLabel"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { History } from '@lucide/vue';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import { useEntitlements } from '@/features/billing/queries';
import { useLink } from '@/features/links/queries';
import PagesSummary from '@/features/pages/PagesSummary.vue';
import { displayUrl } from '@/shared/format';

import BreakdownCard from '../components/BreakdownCard.vue';
import ExportMenu from '../components/ExportMenu.vue';
import FilterBar from '../components/FilterBar.vue';
import KpiTiles from '../components/KpiTiles.vue';
import TrendChart from '../components/TrendChart.vue';
import WeekInsights from '../components/WeekInsights.vue';
import {
  defaultInterval,
  filtersFromQuery,
  filtersToQuery,
  type Interval,
  type ReportFilters,
} from '../filters';
import { useReport } from '../queries';
import {
  destinationLabel,
  deviceLabel,
  paramLabel,
  placeLabel,
  referrerLabel,
  shownUtm,
} from '../labels';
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

type Tab = 'traffic' | 'geography' | 'devices' | 'utm' | 'pages';
const TABS: Tab[] = ['traffic', 'geography', 'devices', 'utm', 'pages'];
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

const utmSections = computed(() => shownUtm((key) => rows(utm.data.value, key)));

function linkRowLabel(row: BreakdownRow): string {
  if (row.deleted) return `Deleted link #${String(row.value)}`;
  return row.title || (row.short_url ? displayUrl(row.short_url) : `Link #${String(row.value)}`);
}

function scopeToLink(row: BreakdownRow) {
  filters.value = { ...filters.value, linkId: Number(row.value) };
}
</script>
