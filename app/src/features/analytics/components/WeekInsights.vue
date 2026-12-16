<template>
  <div class="mb-4" data-test="insights">
    <div class="mb-2 font-medium">Last 7 days at a glance</div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card
        v-for="card in cards"
        :key="card.key"
        class="py-4 shadow-none"
        :data-test="`insight-${card.key}`"
      >
        <CardContent class="flex items-start gap-2 px-4">
          <component :is="icons[card.icon] ?? Lightbulb" class="text-primary size-5 shrink-0" />
          <div class="min-w-0 flex-1">
            <div class="text-muted-foreground text-xs">{{ card.title }}</div>
            <Skeleton v-if="loading" class="h-4 w-full" />
            <div v-else class="text-sm">{{ card.text || 'Not enough data yet.' }}</div>
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Clock, Lightbulb, Share2, TrendingUp, Trophy } from '@lucide/vue';

import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { computed, type Component } from 'vue';

import { DEFAULT_FILTERS, type ReportFilters } from '../filters';
import { weekInsights } from '../insights';
import { useReport } from '../queries';

/** Insight icon names (Material names in `insights.ts`) to lucide icons. */
const icons: Record<string, Component> = {
  emoji_events: Trophy,
  trending_up: TrendingUp,
  schedule: Clock,
  share: Share2,
};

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
