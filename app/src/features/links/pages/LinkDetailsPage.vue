<template>
  <div class="p-4">
    <div class="mx-auto max-w-280">
      <div class="mb-4 flex items-center gap-2">
        <IconButton label="Back to links" :to="{ name: 'links' }" :tooltip="false">
          <ArrowLeft />
        </IconButton>
        <Skeleton v-if="link.isLoading.value" class="h-7 w-60" />
        <h1 v-else class="min-w-0 flex-1 truncate text-2xl font-medium" data-test="link-title">
          {{ heading }}
        </h1>
        <div v-if="link.isLoading.value" class="flex-1" />
        <template v-if="data">
          <IconButton
            v-if="can('editor')"
            label="Edit link"
            :tooltip="false"
            data-test="details-edit"
            @click="editOpen = true"
          >
            <Pencil />
          </IconButton>
          <Button
            variant="outline"
            class="text-primary"
            data-test="details-copy"
            @click="copyText(data.short_url, `Copied ${displayUrl(data.short_url)}`)"
          >
            <Copy /> Copy
          </Button>
        </template>
      </div>

      <Alert v-if="link.isError.value" variant="destructive">
        <AlertDescription>{{ errorMessage(link.error.value) }}</AlertDescription>
      </Alert>

      <template v-else-if="data">
        <div class="mb-6 grid gap-4 md:grid-cols-12">
          <Card class="h-full shadow-none md:col-span-8" data-test="details-card">
            <CardContent class="grid gap-4">
              <div>
                <div class="text-muted-foreground text-xs">Short link</div>
                <a
                  :href="data.short_url"
                  target="_blank"
                  rel="noopener"
                  class="text-primary text-xl"
                  data-test="details-short-url"
                  >{{ displayUrl(data.short_url) }}</a
                >
              </div>
              <div>
                <div class="text-muted-foreground text-xs">Destination</div>
                <a :href="data.long_url" target="_blank" rel="noopener" class="block truncate">{{
                  data.destination
                }}</a>
              </div>
              <div v-for="d in platformDestinations" :key="d.label" :data-test="d.test">
                <div class="text-muted-foreground text-xs">{{ d.label }}</div>
                <a :href="d.url" target="_blank" rel="noopener" class="block truncate">{{
                  d.url
                }}</a>
              </div>
              <div class="flex flex-wrap gap-8">
                <div>
                  <div class="text-muted-foreground text-xs">Tags</div>
                  <div v-if="data.tags.length" class="flex flex-wrap gap-1">
                    <Badge v-for="t in data.tags" :key="t" variant="secondary" class="gap-1">
                      <Tag class="size-3" />{{ t }}
                    </Badge>
                  </div>
                  <div v-else class="text-muted-foreground">No tags</div>
                </div>
                <div>
                  <div class="text-muted-foreground text-xs">Created</div>
                  <div>{{ formatDate(data.created_at) }}</div>
                </div>
                <div v-if="data.expires_at">
                  <div class="text-muted-foreground text-xs">Expires</div>
                  <div>{{ formatDate(data.expires_at) }}</div>
                </div>
                <div v-if="data.forward_query" data-test="details-forward">
                  <div class="text-muted-foreground text-xs">Parameters</div>
                  <div>Passed to the destination</div>
                </div>
                <div v-if="utm.length" data-test="details-utm">
                  <div class="text-muted-foreground text-xs">UTM</div>
                  <div v-for="[field, value] in utm" :key="field">{{ field }} = {{ value }}</div>
                </div>
                <div v-if="Object.keys(data.params).length" data-test="details-params">
                  <div class="text-muted-foreground text-xs">Custom parameters</div>
                  <div v-for="(value, name) in data.params" :key="name">
                    {{ name }}<template v-if="value !== null"> = {{ value }}</template>
                  </div>
                </div>
                <div v-if="data.external_id">
                  <div class="text-muted-foreground text-xs">Your reference</div>
                  <div>{{ data.external_id }}</div>
                </div>
                <div v-if="data.archived || data.blocked">
                  <div class="text-muted-foreground text-xs">Status</div>
                  <Badge v-if="data.blocked" variant="destructive">Blocked</Badge>
                  <Badge v-else variant="secondary">Archived</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card class="h-full shadow-none md:col-span-4" data-test="details-qr">
            <CardContent class="grid gap-3">
              <div class="flex items-center justify-between">
                <div class="font-medium">QR code</div>
                <Button
                  v-if="!qr && can('editor')"
                  as-child
                  variant="ghost"
                  size="sm"
                  class="text-primary"
                  data-test="details-create-qr"
                >
                  <router-link :to="{ name: 'qr-create', query: { link_id: data.id } }">
                    <Plus /> Create QR code
                  </router-link>
                </Button>
              </div>
              <div v-if="qr" class="flex flex-col items-center gap-2">
                <QrImage :qr="qr" :size="128" />
                <Button variant="ghost" size="sm" class="text-primary" @click="download">
                  <Download /> Download PNG
                </Button>
              </div>
              <div v-else class="text-muted-foreground">
                No QR code yet. One code keeps working even if you change the destination.
              </div>
            </CardContent>
          </Card>
        </div>

        <div class="mb-4 flex items-center gap-2">
          <h2 class="flex-1 text-lg font-medium">Link analytics</h2>
          <ButtonToggle v-model="period" :options="PERIOD_OPTIONS" data-test="details-period" />
          <Button as-child variant="ghost" size="sm" class="text-primary">
            <router-link :to="{ name: 'analytics', query: { link_id: data.id, period } }"
              >Open in Analytics</router-link
            >
          </Button>
        </div>

        <KpiTiles :report="overview.data.value" :loading="overview.isLoading.value" class="mb-4" />

        <Card class="mb-4 p-4 shadow-none">
          <TrendChart
            v-model:interval="interval"
            :points="trend(traffic.data.value)"
            :loading="traffic.isFetching.value"
          />
        </Card>

        <div class="grid gap-4 md:grid-cols-2">
          <BreakdownCard
            title="Locations"
            test-id="details-countries"
            :rows="rows(geography.data.value, 'countries')"
            :loading="geography.isLoading.value"
            :label="(r) => countryName(r.value as string | null)"
          />
          <BreakdownCard
            title="Referrers"
            test-id="details-referrers"
            :rows="rows(traffic.data.value, 'referrers')"
            :loading="traffic.isLoading.value"
            :label="referrerLabel"
          />
          <BreakdownCard
            title="Devices"
            test-id="details-devices"
            :rows="rows(devices.data.value, 'device_types')"
            :loading="devices.isLoading.value"
            :label="deviceLabel"
          />
          <BreakdownCard
            title="Cities"
            test-id="details-cities"
            :rows="rows(geography.data.value, 'cities')"
            :loading="geography.isLoading.value"
            :label="placeLabel"
          />
          <BreakdownCard
            v-if="platformDestinations.length"
            title="Destination served"
            test-id="details-destinations"
            :rows="rows(devices.data.value, 'destinations')"
            :loading="devices.isLoading.value"
            :label="destinationLabel"
          />
        </div>
      </template>
    </div>

    <LinkFormDialog v-model="editOpen" :link="data" @saved="onSaved" />
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, Copy, Download, Pencil, Plus, Tag } from '@lucide/vue';

import ButtonToggle from '@/components/ButtonToggle.vue';
import IconButton from '@/components/IconButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { notify } from '@/lib/dialogs';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { errorMessage } from '@/api/errors';
import BreakdownCard from '@/features/analytics/components/BreakdownCard.vue';
import KpiTiles from '@/features/analytics/components/KpiTiles.vue';
import TrendChart from '@/features/analytics/components/TrendChart.vue';
import {
  DEFAULT_FILTERS,
  defaultInterval,
  type Interval,
  type ReportFilters,
} from '@/features/analytics/filters';
import {
  destinationLabel,
  deviceLabel,
  placeLabel,
  referrerLabel,
} from '@/features/analytics/labels';
import { useReport } from '@/features/analytics/queries';
import { countryName, rows, trend } from '@/features/analytics/rows';
import QrImage from '@/features/qr/components/QrImage.vue';
import { downloadQr } from '@/features/qr/download';
import { useQrCodes } from '@/features/qr/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { copyText } from '@/shared/clipboard';
import { displayUrl, formatDate } from '@/shared/format';

import LinkFormDialog from '../components/LinkFormDialog.vue';
import { UTM_FIELDS } from '../form';
import { useLink } from '../queries';

const PERIOD_OPTIONS = [
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: '90 days', value: '90d' },
];

const route = useRoute();
const store = useWorkspaceStore();
const { can } = useCurrentWorkspace();

const id = computed(() => {
  const n = Number(route.params.id);
  return Number.isInteger(n) && n > 0 ? n : null;
});
const link = useLink(id);
const data = computed(() => link.data.value ?? null);
const heading = computed(() =>
  data.value ? data.value.title || displayUrl(data.value.short_url) : '',
);

const utm = computed(() =>
  UTM_FIELDS.map((f) => [f, data.value?.utm[f] ?? ''] as const).filter(([, v]) => v),
);

const platformDestinations = computed(() =>
  [
    { label: 'iPhone and iPad', url: data.value?.ios_destination, test: 'details-ios' },
    { label: 'Android', url: data.value?.android_destination, test: 'details-android' },
  ].filter((d): d is { label: string; url: string; test: string } => !!d.url),
);

const qrs = useQrCodes(() => ({ linkId: id.value }));
const qr = computed(() => qrs.data.value?.pages[0]?.[0] ?? null);

const period = ref<'7d' | '30d' | '90d'>('30d');
const filters = computed<ReportFilters>(() => ({
  ...DEFAULT_FILTERS,
  period: period.value,
  linkId: id.value,
}));
const interval = ref<Interval>(defaultInterval(filters.value));
watch(period, () => (interval.value = defaultInterval(filters.value)));

const ready = () => id.value != null;
const overview = useReport('overview', filters, {}, ready);
const traffic = useReport(
  'traffic',
  filters,
  () => ({ interval: interval.value, limit: 20 }),
  ready,
);
const geography = useReport('geography', filters, { limit: 20 }, ready);
const devices = useReport('devices', filters, { limit: 20 }, ready);

const editOpen = ref(false);
function onSaved() {
  notify({ type: 'positive', message: 'Link saved' });
  void link.refetch();
}

async function download() {
  if (!qr.value || !store.currentId) return;
  try {
    await downloadQr(store.currentId, qr.value, 'png');
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
