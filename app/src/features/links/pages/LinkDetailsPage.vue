<template>
  <q-page padding>
    <div class="details-page">
      <div class="row items-center no-wrap q-mb-md">
        <q-btn flat round icon="arrow_back" aria-label="Back to links" :to="{ name: 'links' }" />
        <q-skeleton v-if="link.isLoading.value" type="text" width="240px" class="text-h5" />
        <div v-else class="text-h5 ellipsis q-ml-sm" data-test="link-title">{{ heading }}</div>
        <q-space />
        <template v-if="data">
          <q-btn
            v-if="can('editor')"
            flat
            round
            icon="edit"
            aria-label="Edit link"
            data-test="details-edit"
            @click="editOpen = true"
          />
          <q-btn
            outline
            color="primary"
            no-caps
            icon="content_copy"
            label="Copy"
            class="q-ml-sm"
            data-test="details-copy"
            @click="copyText(data.short_url, `Copied ${displayUrl(data.short_url)}`)"
          />
        </template>
      </div>

      <q-banner v-if="link.isError.value" class="bg-red-1 text-negative" rounded>
        {{ errorMessage(link.error.value) }}
      </q-banner>

      <template v-else-if="data">
        <div class="row q-col-gutter-md q-mb-lg">
          <div class="col-12 col-md-8">
            <q-card flat bordered class="full-height" data-test="details-card">
              <q-card-section class="q-gutter-y-md">
                <div>
                  <div class="text-caption text-grey-7">Short link</div>
                  <a
                    :href="data.short_url"
                    target="_blank"
                    rel="noopener"
                    class="text-h6 text-primary"
                    data-test="details-short-url"
                    >{{ displayUrl(data.short_url) }}</a
                  >
                </div>
                <div>
                  <div class="text-caption text-grey-7">Destination</div>
                  <a :href="data.long_url" target="_blank" rel="noopener" class="ellipsis block">{{
                    data.destination
                  }}</a>
                </div>
                <div class="row q-gutter-lg">
                  <div>
                    <div class="text-caption text-grey-7">Tags</div>
                    <div v-if="data.tags.length">
                      <q-chip v-for="t in data.tags" :key="t" dense icon="sell">{{ t }}</q-chip>
                    </div>
                    <div v-else class="text-grey-7">No tags</div>
                  </div>
                  <div>
                    <div class="text-caption text-grey-7">Created</div>
                    <div>{{ formatDate(data.created_at) }}</div>
                  </div>
                  <div v-if="data.expires_at">
                    <div class="text-caption text-grey-7">Expires</div>
                    <div>{{ formatDate(data.expires_at) }}</div>
                  </div>
                  <div v-if="data.archived || data.blocked">
                    <div class="text-caption text-grey-7">Status</div>
                    <q-badge v-if="data.blocked" color="negative" label="Blocked" />
                    <q-badge v-else color="grey-7" label="Archived" />
                  </div>
                </div>
              </q-card-section>
            </q-card>
          </div>
          <div class="col-12 col-md-4">
            <q-card flat bordered class="full-height" data-test="details-qr">
              <q-card-section class="row items-center">
                <div class="text-subtitle1">QR code</div>
                <q-space />
                <q-btn
                  v-if="!qr && can('editor')"
                  flat
                  dense
                  no-caps
                  color="primary"
                  icon="add"
                  label="Create QR code"
                  data-test="details-create-qr"
                  :to="{ name: 'qr-codes', query: { link_id: data.id, create: '1' } }"
                />
              </q-card-section>
              <q-card-section v-if="qr" class="column items-center q-gutter-sm">
                <QrImage :qr="qr" :size="128" />
                <q-btn
                  flat
                  dense
                  no-caps
                  color="primary"
                  icon="download"
                  label="Download PNG"
                  @click="download"
                />
              </q-card-section>
              <q-card-section v-else class="text-grey-7">
                No QR code yet. One code keeps working even if you change the destination.
              </q-card-section>
            </q-card>
          </div>
        </div>

        <div class="row items-center q-mb-md">
          <div class="text-h6">Link analytics</div>
          <q-space />
          <q-btn-toggle
            v-model="period"
            dense
            no-caps
            unelevated
            toggle-color="primary"
            :options="PERIOD_OPTIONS"
            data-test="details-period"
          />
          <q-btn
            flat
            dense
            no-caps
            color="primary"
            label="Open in Analytics"
            class="q-ml-sm"
            :to="{ name: 'analytics', query: { link_id: data.id, period } }"
          />
        </div>

        <KpiTiles
          :report="overview.data.value"
          :loading="overview.isLoading.value"
          class="q-mb-md"
        />

        <q-card flat bordered class="q-mb-md">
          <q-card-section>
            <TrendChart
              v-model:interval="interval"
              :points="trend(traffic.data.value)"
              :loading="traffic.isFetching.value"
            />
          </q-card-section>
        </q-card>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Locations"
              test-id="details-countries"
              :rows="rows(geography.data.value, 'countries')"
              :loading="geography.isLoading.value"
              :label="(r) => countryName(r.value as string | null)"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Referrers"
              test-id="details-referrers"
              :rows="rows(traffic.data.value, 'referrers')"
              :loading="traffic.isLoading.value"
              :label="referrerLabel"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Devices"
              test-id="details-devices"
              :rows="rows(devices.data.value, 'device_types')"
              :loading="devices.isLoading.value"
              :label="deviceLabel"
            />
          </div>
          <div class="col-12 col-md-6">
            <BreakdownCard
              title="Cities"
              test-id="details-cities"
              :rows="rows(geography.data.value, 'cities')"
              :loading="geography.isLoading.value"
              :label="placeLabel"
            />
          </div>
        </div>
      </template>
    </div>

    <LinkFormDialog v-model="editOpen" :link="data" @saved="onSaved" />
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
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
import { deviceLabel, placeLabel, referrerLabel } from '@/features/analytics/labels';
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
import { useLink } from '../queries';

const PERIOD_OPTIONS = [
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: '90 days', value: '90d' },
];

const $q = useQuasar();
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
  $q.notify({ type: 'positive', message: 'Link saved' });
  void link.refetch();
}

async function download() {
  if (!qr.value || !store.currentId) return;
  try {
    await downloadQr(store.currentId, qr.value, 'png');
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>

<style scoped>
.details-page {
  max-width: 1120px;
  margin: 0 auto;
}
</style>
