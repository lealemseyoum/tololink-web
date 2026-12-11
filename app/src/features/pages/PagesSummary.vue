<template>
  <div data-test="pages-summary">
    <q-banner v-if="ignored" rounded dense class="bg-grey-2 q-mb-md" data-test="pages-ignored">
      <template #avatar><q-icon name="info" /></template>
      Link, tag, campaign and channel filters don't apply to pages.
    </q-banner>
    <q-banner v-if="report.isError.value" rounded class="bg-red-1 text-negative q-mb-md">
      {{ errorMessage(report.error.value) }}
    </q-banner>
    <q-banner
      v-else-if="data && !data.meta?.pages"
      rounded
      class="bg-blue-1 q-mb-md"
      data-test="pages-none"
    >
      You have no pages yet.
      <template #action>
        <q-btn flat no-caps color="primary" label="Create a page" :to="{ name: 'pages-list' }" />
      </template>
    </q-banner>

    <PageKpiTiles :report="data" class="q-mb-md" />

    <q-card flat bordered class="q-mb-md">
      <q-card-section>
        <TrendChart
          v-model:interval="interval"
          title="Page views and link clicks over time"
          :series="PAGE_SERIES"
          :points="pageTrend(data)"
          :loading="report.isFetching.value"
        />
      </q-card-section>
    </q-card>

    <div class="row q-col-gutter-md">
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Top pages"
          test-id="top-pages"
          measure-label="Views"
          :rows="topPages(data)"
          :loading="report.isLoading.value"
          :label="(r) => r.title || 'Untitled page'"
        >
          <template #label="{ row }">
            <router-link
              :to="{ name: 'page-analytics', params: { id: String(row.value) } }"
              class="text-primary"
              >{{ row.title || 'Untitled page' }}</router-link
            >
          </template>
        </BreakdownCard>
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Referrers"
          test-id="pages-referrers"
          measure-label="Views"
          :rows="pageRows(data, 'referrers')"
          :loading="report.isLoading.value"
          :label="referrerLabel"
        />
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Locations"
          test-id="pages-countries"
          measure-label="Views"
          :rows="pageRows(data, 'countries')"
          :loading="report.isLoading.value"
          :label="(r) => countryName(r.value as string | null)"
        />
      </div>
      <div class="col-12 col-md-6">
        <BreakdownCard
          title="Devices"
          test-id="pages-devices"
          measure-label="Views"
          :rows="pageRows(data, 'device_types')"
          :loading="report.isLoading.value"
          :label="deviceLabel"
        />
      </div>
    </div>
    <p class="text-caption text-grey-7 q-mt-md">
      Views count visits to your published pages; bots aren't counted unless you include them. Link
      clicks are clicks on the short links of your pages.
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { errorMessage } from '@/api/errors';
import BreakdownCard from '@/features/analytics/components/BreakdownCard.vue';
import TrendChart from '@/features/analytics/components/TrendChart.vue';
import { defaultInterval, type Interval, type ReportFilters } from '@/features/analytics/filters';
import { deviceLabel, referrerLabel } from '@/features/analytics/labels';
import { countryName } from '@/features/analytics/rows';

import {
  hasLinkFilters,
  PAGE_SERIES,
  pageRows,
  pageTrend,
  topPages,
  usePagesSummary,
} from './analytics';
import PageKpiTiles from './PageKpiTiles.vue';

const props = defineProps<{ filters: ReportFilters }>();

const interval = ref<Interval>(defaultInterval(props.filters));
watch(
  () => [props.filters.period, props.filters.start, props.filters.end],
  () => (interval.value = defaultInterval(props.filters)),
);

const report = usePagesSummary(
  () => props.filters,
  () => interval.value,
);
const data = computed(() => report.data.value);
const ignored = computed(() => hasLinkFilters(props.filters));
</script>
