<template>
  <div class="q-mb-md" data-test="insights">
    <div class="text-subtitle1 q-mb-sm">Last 7 days at a glance</div>
    <div class="row q-col-gutter-md">
      <div v-for="card in cards" :key="card.key" class="col-12 col-sm-6 col-lg-3">
        <q-card flat bordered class="full-height" :data-test="`insight-${card.key}`">
          <q-card-section class="row no-wrap items-start q-gutter-sm">
            <q-icon :name="card.icon" size="22px" color="primary" />
            <div class="col">
              <div class="text-caption text-grey-7">{{ card.title }}</div>
              <q-skeleton v-if="loading" type="text" />
              <div v-else class="text-body2">{{ card.text || 'Not enough data yet.' }}</div>
            </div>
          </q-card-section>
        </q-card>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { DEFAULT_FILTERS, type ReportFilters } from '../filters';
import { weekInsights } from '../insights';
import { useReport } from '../queries';

const props = defineProps<{ filters: ReportFilters }>();

/** The page's filters (link, tag, campaign...) over the last 7 days. */
const week = computed<ReportFilters>(() => ({
  ...DEFAULT_FILTERS,
  ...props.filters,
  period: '7d',
  start: null,
  end: null,
}));
const overview = useReport('overview', week);
const traffic = useReport('traffic', week, { interval: 'hour', limit: 1 });
const loading = computed(() => overview.isLoading.value || traffic.isLoading.value);
const cards = computed(() => weekInsights(overview.data.value, traffic.data.value));
</script>
