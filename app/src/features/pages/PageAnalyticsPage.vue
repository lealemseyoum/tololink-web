<template>
  <div class="p-4">
    <div class="mx-auto max-w-280">
      <div class="mb-4 flex items-center gap-2">
        <IconButton label="Back to pages" :to="{ name: 'pages-list' }" :tooltip="false">
          <ArrowLeft />
        </IconButton>
        <Skeleton v-if="page.isLoading.value" class="h-7 w-60" />
        <h1 v-else class="min-w-0 flex-1 truncate text-2xl font-medium" data-test="page-title">
          {{ page.data.value?.title ?? 'Page analytics' }}
        </h1>
        <template v-if="page.data.value">
          <IconButton
            label="Edit page"
            :to="{ name: 'pages-edit', params: { pageId: id, tab: 'build' } }"
            :tooltip="false"
          >
            <Pencil />
          </IconButton>
          <Button
            v-if="page.data.value.state !== 'draft'"
            as-child
            variant="outline"
            class="text-primary"
          >
            <a :href="page.data.value.url" target="_blank" rel="noopener"
              ><ExternalLink /> Open page</a
            >
          </Button>
        </template>
      </div>

      <Alert v-if="report.isError.value" variant="destructive">
        <AlertDescription>{{ errorMessage(report.error.value) }}</AlertDescription>
      </Alert>

      <template v-else>
        <div class="mb-4 flex items-center">
          <h2 class="flex-1 text-lg font-medium">Page analytics</h2>
          <ButtonToggle v-model="period" :options="PERIOD_OPTIONS" data-test="page-period" />
        </div>

        <Alert v-if="page.data.value?.state === 'draft'" class="mb-4" data-test="page-draft">
          <AlertDescription>
            This page isn't published yet. Views are counted once it's live.
          </AlertDescription>
        </Alert>

        <PageKpiTiles :report="data" class="mb-4" />

        <Card class="mb-4 p-4 shadow-none">
          <TrendChart
            v-model:interval="interval"
            title="Views and clicks over time"
            :series="PAGE_SERIES"
            :points="pageTrend(data)"
            :loading="report.isFetching.value"
          />
        </Card>

        <div class="grid gap-4 md:grid-cols-2">
          <BreakdownCard
            title="Link clicks"
            test-id="page-links"
            measure-label="Clicks"
            :rows="linkRows"
            :loading="report.isLoading.value"
          >
            <template #label="{ row }">
              <a :href="String(row.value)" target="_blank" rel="noopener" class="text-primary">
                {{ displayUrl(String(row.value)) }}
              </a>
            </template>
          </BreakdownCard>
          <BreakdownCard
            title="Referrers"
            test-id="page-referrers"
            measure-label="Views"
            :rows="pageRows(data, 'referrers')"
            :loading="report.isLoading.value"
            :label="referrerLabel"
          />
          <BreakdownCard
            title="Sources"
            test-id="page-sources"
            measure-label="Views"
            :rows="pageRows(data, 'utm_sources')"
            :loading="report.isLoading.value"
            :label="sourceLabel"
          />
          <BreakdownCard
            v-for="s in utmSections"
            :key="s.key"
            :title="s.title"
            :test-id="`page-utm-${s.key}`"
            measure-label="Views"
            :rows="pageRows(data, `utm_${s.key}s`)"
            :loading="report.isLoading.value"
            :label="(r) => (r.value === null ? 'Not set' : String(r.value))"
          />
          <BreakdownCard
            title="Locations"
            test-id="page-countries"
            measure-label="Views"
            :rows="pageRows(data, 'countries')"
            :loading="report.isLoading.value"
            :label="(r) => countryName(r.value as string | null)"
          />
          <BreakdownCard
            title="Devices"
            test-id="page-devices"
            measure-label="Views"
            :rows="pageRows(data, 'device_types')"
            :loading="report.isLoading.value"
            :label="deviceLabel"
          />
          <BreakdownCard
            title="Cities"
            test-id="page-cities"
            measure-label="Views"
            :rows="pageRows(data, 'cities')"
            :loading="report.isLoading.value"
            :label="placeLabel"
          />
          <BreakdownCard
            title="Taps"
            test-id="page-taps"
            measure-label="Taps"
            :rows="tapRows"
            :loading="report.isLoading.value"
          />
        </div>
        <p v-if="data?.meta?.attribution" class="text-muted-foreground mt-4 text-xs">
          {{ data.meta.attribution }}. Views count visits that ran the page; bots aren't counted.
        </p>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, ExternalLink, Pencil } from '@lucide/vue';

import ButtonToggle from '@/components/ButtonToggle.vue';
import IconButton from '@/components/IconButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { errorMessage } from '@/api/errors';
import BreakdownCard from '@/features/analytics/components/BreakdownCard.vue';
import TrendChart from '@/features/analytics/components/TrendChart.vue';
import { defaultInterval, DEFAULT_FILTERS, type Interval } from '@/features/analytics/filters';
import {
  deviceLabel,
  placeLabel,
  referrerLabel,
  sourceLabel,
  UTM_SECTIONS,
} from '@/features/analytics/labels';
import { countryName, type BreakdownRow } from '@/features/analytics/rows';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';
import { displayUrl } from '@/shared/format';

import {
  PAGE_SERIES,
  pageLinks,
  pageRows,
  pageTrend,
  tapRows as toTapRows,
  usePageReport,
  type PagePeriod,
} from './analytics';
import { pagesApi } from './api';
import PageKpiTiles from './PageKpiTiles.vue';

const PERIOD_OPTIONS = [
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: '90 days', value: '90d' },
];

const route = useRoute();
const store = useWorkspaceStore();
const id = computed(() => (typeof route.params.id === 'string' ? route.params.id : null));

const page = useQuery({
  queryKey: computed(() => [...wsKey(store.currentId, 'pages', 'one'), id.value]),
  queryFn: () => pagesApi(store.currentId!).get(id.value!),
  enabled: computed(() => !!store.currentId && !!id.value),
});

const period = ref<PagePeriod>('30d');
const interval = ref<Interval>(defaultInterval({ ...DEFAULT_FILTERS, period: period.value }));
watch(period, (p) => (interval.value = defaultInterval({ ...DEFAULT_FILTERS, period: p })));

const report = usePageReport(id, () => ({ period: period.value, interval: interval.value }));
const data = computed(() => report.data.value);

const linkRows = computed<BreakdownRow[]>(() =>
  pageLinks(data.value).map((l) => ({
    value: l.url,
    total: l.clicks,
    clicks: l.clicks,
    scans: 0,
    unique_visitors: l.unique_visitors,
  })),
);
// Sources have their own card; the other UTM values appear once a visit brought one.
const utmSections = computed(() =>
  UTM_SECTIONS.filter(
    (s) =>
      s.key !== 'source' && pageRows(data.value, `utm_${s.key}s`).some((r) => r.value !== null),
  ),
);
const tapRows = computed(() => toTapRows(data.value));
</script>
