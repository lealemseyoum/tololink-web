<template>
  <div data-test="pages-summary">
    <Alert v-if="ignored" class="mb-4" data-test="pages-ignored">
      <Info />
      <AlertDescription>
        Link, tag, campaign and channel filters don't apply to pages.
      </AlertDescription>
    </Alert>
    <Alert v-if="report.isError.value" variant="destructive" class="mb-4">
      <AlertDescription>{{ errorMessage(report.error.value) }}</AlertDescription>
    </Alert>
    <Alert v-else-if="data && !data.meta?.pages" class="mb-4" data-test="pages-none">
      <AlertDescription class="flex items-center justify-between gap-2">
        You have no pages yet.
        <Button as-child variant="ghost" size="sm" class="text-primary">
          <router-link :to="{ name: 'pages-list' }">Create a page</router-link>
        </Button>
      </AlertDescription>
    </Alert>

    <PageKpiTiles :report="data" class="mb-4" />

    <Card class="mb-4 p-4 shadow-none">
        <TrendChart
          v-model:interval="interval"
          title="Page views and link clicks over time"
          :series="PAGE_SERIES"
          :points="pageTrend(data)"
          :loading="report.isFetching.value"
        />
    </Card>

    <div class="grid gap-4 md:grid-cols-2">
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
              class="text-primary hover:underline"
              >{{ row.title || 'Untitled page' }}</router-link
            >
          </template>
        </BreakdownCard>
        <BreakdownCard
          title="Referrers"
          test-id="pages-referrers"
          measure-label="Views"
          :rows="pageRows(data, 'referrers')"
          :loading="report.isLoading.value"
          :label="referrerLabel"
        />
        <BreakdownCard
          title="Locations"
          test-id="pages-countries"
          measure-label="Views"
          :rows="pageRows(data, 'countries')"
          :loading="report.isLoading.value"
          :label="(r) => countryName(r.value as string | null)"
        />
        <BreakdownCard
          title="Devices"
          test-id="pages-devices"
          measure-label="Views"
          :rows="pageRows(data, 'device_types')"
          :loading="report.isLoading.value"
          :label="deviceLabel"
        />
    </div>
    <p class="text-muted-foreground mt-4 text-xs">
      Views count visits to your published pages; bots aren't counted unless you include them. Link
      clicks are clicks on the short links of your pages.
    </p>
  </div>
</template>

<script setup lang="ts">
import { Info } from '@lucide/vue';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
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
