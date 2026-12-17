<template>
  <ul class="grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-4" data-test="home-stats">
    <li v-for="t in tiles" :key="t.key">
      <router-link
        :to="t.to"
        class="bg-card hover:border-primary focus-visible:ring-ring/50 grid h-full gap-1 rounded-xl border p-4 transition-shadow outline-none hover:shadow-md focus-visible:ring-[3px]"
        :data-test="`stat-${t.key}`"
      >
        <span class="flex items-center gap-2">
          <span
            class="bg-primary/10 text-primary grid size-8 place-items-center rounded-lg"
            aria-hidden="true"
          >
            <component :is="t.icon" class="size-4" />
          </span>
          <span class="text-muted-foreground text-sm">{{ t.label }}</span>
        </span>
        <Skeleton v-if="t.loading" class="mt-1 h-8 w-16" />
        <span v-else class="text-2xl font-bold" :data-test="`stat-${t.key}-value`">{{
          t.value
        }}</span>
        <span v-if="t.note" class="text-muted-foreground text-xs">{{ t.note }}</span>
      </router-link>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { ChartColumn, FileText, Link2, QrCode } from '@lucide/vue';
import { computed, type Component } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

import { Skeleton } from '@/components/ui/skeleton';
import { DEFAULT_FILTERS } from '@/features/analytics/filters';
import { useReport } from '@/features/analytics/queries';
import { useUsage } from '@/features/billing/queries';

import { engagementNote, usedOf } from './home';

interface Tile {
  key: string;
  label: string;
  value: string;
  note?: string;
  loading: boolean;
  icon: Component;
  to: RouteLocationRaw;
}

const usage = useUsage();
const week = { ...DEFAULT_FILTERS, period: '7d' as const, start: null, end: null };
const overview = useReport('overview', week);

const num = (n: number | null) => (n == null ? '–' : n.toLocaleString('en'));

const tiles = computed<Tile[]>(() => [
  {
    key: 'links',
    label: 'Links this month',
    value: num(usedOf(usage.data.value, 'links.per_month')),
    loading: usage.isLoading.value,
    icon: Link2,
    to: { name: 'links' },
  },
  {
    key: 'qr',
    label: 'Dynamic QR codes',
    value: num(usedOf(usage.data.value, 'qr.dynamic.max')),
    loading: usage.isLoading.value,
    icon: QrCode,
    to: { name: 'qr-codes' },
  },
  {
    key: 'pages',
    label: 'Your Pages',
    value: num(usedOf(usage.data.value, 'pages.max')),
    loading: usage.isLoading.value,
    icon: FileText,
    to: { name: 'pages-list' },
  },
  {
    key: 'engagements',
    label: 'Engagements, 7 days',
    value: num(overview.data.value?.totals.total ?? null),
    note: engagementNote(overview.data.value?.change?.total),
    loading: overview.isLoading.value,
    icon: ChartColumn,
    to: { name: 'analytics' },
  },
]);
</script>
