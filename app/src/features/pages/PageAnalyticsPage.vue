<template>
  <q-page padding>
    <div class="details-page">
      <div class="row items-center no-wrap q-mb-md">
        <q-btn
          flat
          round
          icon="arrow_back"
          aria-label="Back to pages"
          :to="{ name: 'pages-list' }"
        />
        <q-skeleton v-if="page.isLoading.value" type="text" width="240px" class="text-h5" />
        <div v-else class="text-h5 ellipsis q-ml-sm" data-test="page-title">
          {{ page.data.value?.title ?? 'Page analytics' }}
        </div>
        <q-space />
        <template v-if="page.data.value">
          <q-btn
            flat
            round
            icon="edit"
            aria-label="Edit page"
            :to="{ name: 'pages-edit', params: { pageId: id, tab: 'build' } }"
          />
          <q-btn
            v-if="page.data.value.state !== 'draft'"
            outline
            color="primary"
            no-caps
            icon="open_in_new"
            label="Open page"
            class="q-ml-sm"
            :href="page.data.value.url"
            target="_blank"
            rel="noopener"
          />
        </template>
      </div>

      <q-banner v-if="report.isError.value" class="bg-red-1 text-negative" rounded>
        {{ errorMessage(report.error.value) }}
      </q-banner>

      <template v-else>
        <div class="row items-center q-mb-md">
          <div class="text-h6">Page analytics</div>
          <q-space />
          <q-btn-toggle
            v-model="period"
            dense
            no-caps
            unelevated
            toggle-color="primary"
            :options="PERIOD_OPTIONS"
            data-test="page-period"
          />
        </div>

        <q-banner
          v-if="page.data.value?.state === 'draft'"
          rounded
          class="bg-blue-1 q-mb-md"
          data-test="page-draft"
        >
          This page isn't published yet. Views are counted once it's live.
        </q-banner>

        <div class="row q-col-gutter-md q-mb-md">
          <div v-for="t in tiles" :key="t.key" class="col-6 col-md-3">
            <q-card flat bordered class="full-height" :data-test="`kpi-${t.key}`">
              <q-card-section>
                <div class="text-caption text-grey-8">{{ t.label }}</div>
                <q-skeleton v-if="!data" type="text" width="50%" class="text-h4" />
                <div v-else class="text-h4 text-weight-medium" data-test="kpi-value">
                  {{ t.value }}
                </div>
                <div v-if="t.change" class="text-caption text-grey-8" data-test="kpi-change">
                  <q-icon :name="t.up ? 'arrow_upward' : 'arrow_downward'" />
                  {{ t.change }} vs previous {{ data?.period.days }} days
                </div>
              </q-card-section>
            </q-card>
          </div>
        </div>

        <q-card flat bordered class="q-mb-md">
          <q-card-section>
            <TrendChart
              v-model:interval="interval"
              title="Views and clicks over time"
              :series="PAGE_SERIES"
              :points="pageTrend(data)"
              :loading="report.isFetching.value"
            />
          </q-card-section>
        </q-card>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-6">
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
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Referrers"
              test-id="page-referrers"
              measure-label="Views"
              :rows="pageRows(data, 'referrers')"
              :loading="report.isLoading.value"
              :label="referrerLabel"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Locations"
              test-id="page-countries"
              measure-label="Views"
              :rows="pageRows(data, 'countries')"
              :loading="report.isLoading.value"
              :label="(r) => countryName(r.value as string | null)"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Devices"
              test-id="page-devices"
              measure-label="Views"
              :rows="pageRows(data, 'device_types')"
              :loading="report.isLoading.value"
              :label="deviceLabel"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Cities"
              test-id="page-cities"
              measure-label="Views"
              :rows="pageRows(data, 'cities')"
              :loading="report.isLoading.value"
              :label="placeLabel"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Taps"
              test-id="page-taps"
              measure-label="Taps"
              :rows="tapRows"
              :loading="report.isLoading.value"
            />
          </div>
        </div>
        <p v-if="data?.meta?.attribution" class="text-caption text-grey-7 q-mt-md">
          {{ data.meta.attribution }}. Views count visits that ran the page; bots aren't counted.
        </p>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { errorMessage } from '@/api/errors';
import BreakdownCard from '@/features/analytics/components/BreakdownCard.vue';
import TrendChart from '@/features/analytics/components/TrendChart.vue';
import { defaultInterval, DEFAULT_FILTERS, type Interval } from '@/features/analytics/filters';
import { deviceLabel, placeLabel, referrerLabel } from '@/features/analytics/labels';
import {
  countryName,
  formatChange,
  formatCount,
  type BreakdownRow,
} from '@/features/analytics/rows';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';
import { displayUrl } from '@/shared/format';

import {
  formatRate,
  PAGE_SERIES,
  pageLinks,
  pageRows,
  pageTrend,
  tapRows as toTapRows,
  usePageReport,
  type PagePeriod,
} from './analytics';
import { pagesApi } from './api';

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

const tiles = computed(() => {
  const t = data.value?.totals;
  const change = data.value?.change ?? {};
  const tile = (key: string, label: string, value: string, pct?: number | null) => ({
    key,
    label,
    value,
    change: formatChange(pct),
    up: (pct ?? 0) >= 0,
  });
  return [
    tile('views', 'Views', formatCount(t?.views ?? 0), change.views),
    tile(
      'unique_visitors',
      'Unique visitors',
      formatCount(t?.unique_visitors ?? 0),
      change.unique_visitors,
    ),
    tile('clicks', 'Link clicks', formatCount(t?.clicks ?? 0), change.clicks),
    tile('ctr', 'Click-through rate', formatRate(t?.ctr)),
  ];
});

const linkRows = computed<BreakdownRow[]>(() =>
  pageLinks(data.value).map((l) => ({
    value: l.url,
    total: l.clicks,
    clicks: l.clicks,
    scans: 0,
    unique_visitors: l.unique_visitors,
  })),
);
const tapRows = computed(() => toTapRows(data.value));
</script>

<style scoped>
.details-page {
  max-width: 1120px;
  margin: 0 auto;
}
</style>
