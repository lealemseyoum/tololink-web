<template>
  <q-page padding>
    <div class="details-page">
      <div class="row items-center no-wrap q-mb-md">
        <q-btn
          flat
          round
          icon="arrow_back"
          aria-label="Back to campaigns"
          :to="{ name: 'campaigns' }"
        />
        <q-skeleton v-if="q.campaign.isLoading.value" type="text" width="240px" class="text-h5" />
        <template v-else-if="campaign">
          <div class="text-h5 ellipsis q-ml-sm" data-test="campaign-title">{{ campaign.name }}</div>
          <q-badge
            class="q-ml-sm"
            :color="STATUS_COLORS[status!]"
            :label="STATUS_LABELS[status!]"
            data-test="campaign-status"
          />
        </template>
        <q-space />
        <template v-if="campaign && can('editor')">
          <q-btn
            flat
            round
            icon="edit"
            aria-label="Edit campaign"
            data-test="details-edit"
            @click="editOpen = true"
          />
          <q-btn
            flat
            round
            icon="delete"
            color="negative"
            aria-label="Delete campaign"
            data-test="details-delete"
            @click="confirmDelete"
          />
        </template>
      </div>

      <q-banner v-if="q.campaign.isError.value" class="bg-red-1 text-negative" rounded>
        {{ errorMessage(q.campaign.error.value) }}
      </q-banner>

      <template v-else-if="campaign">
        <div class="text-body2 text-grey-8 q-mb-xs">{{ dateRange(campaign) }}</div>
        <div
          v-if="campaign.description"
          class="text-body2 q-mb-md"
          data-test="campaign-description"
        >
          {{ campaign.description }}
        </div>

        <div class="row items-center q-mb-md q-mt-md">
          <div class="text-h6">Performance</div>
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
            :to="{ name: 'analytics', query: { campaign_id: campaign.id, period } }"
          />
        </div>

        <div class="row q-col-gutter-md q-mb-md" data-test="campaign-kpis">
          <div v-for="t in tiles" :key="t.key" class="col-6 col-md">
            <q-card flat bordered class="full-height" :data-test="`kpi-${t.key}`">
              <q-card-section>
                <div class="text-caption text-grey-8">{{ t.label }}</div>
                <q-skeleton v-if="report.isLoading.value" type="text" width="50%" class="text-h4" />
                <div v-else class="text-h4 text-weight-medium" data-test="kpi-value">
                  {{ t.value }}
                </div>
              </q-card-section>
            </q-card>
          </div>
        </div>

        <q-card flat bordered class="q-mb-md">
          <q-card-section>
            <TrendChart
              v-model:interval="interval"
              :points="trend(report.data.value)"
              :loading="report.isFetching.value"
            />
          </q-card-section>
        </q-card>

        <q-card flat bordered class="q-mb-md">
          <q-tabs
            v-model="tab"
            align="left"
            no-caps
            active-color="primary"
            indicator-color="primary"
          >
            <q-tab name="links" :label="`Links (${links.length})`" data-test="tab-links" />
            <q-tab name="qr" :label="`QR codes (${qrCodes.length})`" data-test="tab-qr" />
            <q-tab name="pages" :label="`Pages (${pages.length})`" data-test="tab-pages" />
          </q-tabs>
          <q-separator />
          <q-tab-panels v-model="tab" animated>
            <q-tab-panel name="links" class="q-pa-none">
              <div v-if="can('editor')" class="row q-pa-sm">
                <q-space />
                <q-btn
                  flat
                  no-caps
                  color="primary"
                  icon="add"
                  label="Add link"
                  data-test="add-link"
                  @click="openAdd('link')"
                />
              </div>
              <q-list separator data-test="campaign-links">
                <q-item v-if="!links.length" class="text-grey-7">
                  <q-item-section>No links yet. Add links to track them together.</q-item-section>
                </q-item>
                <q-item v-for="l in links" :key="l.id" data-test="campaign-link">
                  <q-item-section>
                    <q-item-label>
                      <router-link :to="{ name: 'link-details', params: { id: l.id } }">{{
                        l.title || displayUrl(l.destination)
                      }}</router-link>
                    </q-item-label>
                    <q-item-label caption>{{ displayUrl(l.short_url) }}</q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <div class="row items-center no-wrap q-gutter-sm">
                      <span class="text-body2" data-test="link-engagements">{{
                        plural(engagementsOf(l.id), 'engagement')
                      }}</span>
                      <q-btn
                        v-if="can('editor')"
                        flat
                        round
                        dense
                        icon="remove_circle_outline"
                        aria-label="Remove from campaign"
                        data-test="remove-link"
                        @click="removeLink(l.id)"
                      />
                    </div>
                  </q-item-section>
                </q-item>
              </q-list>
            </q-tab-panel>

            <q-tab-panel name="qr" class="q-pa-none">
              <div v-if="can('editor')" class="row q-pa-sm">
                <q-space />
                <q-btn
                  flat
                  no-caps
                  color="primary"
                  icon="add"
                  label="Add QR codes"
                  data-test="add-qr"
                  @click="openAdd('qr')"
                />
              </div>
              <q-list separator data-test="campaign-qr-codes">
                <q-item v-if="!qrCodes.length" class="text-grey-7">
                  <q-item-section
                    >No QR codes yet. A website QR code joins with its short link.</q-item-section
                  >
                </q-item>
                <q-item v-for="code in qrCodes" :key="code.id" data-test="campaign-qr">
                  <q-item-section avatar><QrImage :qr="code" :size="48" /></q-item-section>
                  <q-item-section>
                    <q-item-label>{{ code.title || 'Untitled QR code' }}</q-item-label>
                    <q-item-label caption>{{ displayUrl(code.encoded_text) }}</q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <div class="row items-center no-wrap q-gutter-sm">
                      <span class="text-body2" data-test="qr-scans">{{
                        plural(scansOf(code.link_id), 'scan')
                      }}</span>
                      <q-btn
                        v-if="can('editor') && code.link_id != null"
                        flat
                        round
                        dense
                        icon="remove_circle_outline"
                        aria-label="Remove from campaign"
                        data-test="remove-qr"
                        @click="removeQr(code.link_id)"
                      />
                    </div>
                  </q-item-section>
                </q-item>
              </q-list>
            </q-tab-panel>

            <q-tab-panel name="pages" class="q-pa-none">
              <div v-if="can('editor')" class="row q-pa-sm">
                <q-space />
                <q-btn
                  flat
                  no-caps
                  color="primary"
                  icon="add"
                  label="Add pages"
                  data-test="add-page"
                  @click="openAdd('page')"
                />
              </div>
              <q-list separator data-test="campaign-pages">
                <q-item v-if="!pages.length" class="text-grey-7">
                  <q-item-section>No pages yet. Add a page to count its views here.</q-item-section>
                </q-item>
                <q-item v-for="p in pages" :key="p.id" data-test="campaign-page">
                  <q-item-section>
                    <q-item-label>
                      <router-link :to="{ name: 'page-analytics', params: { id: p.id } }">{{
                        p.title
                      }}</router-link>
                      <q-badge
                        v-if="p.state === 'draft'"
                        class="q-ml-sm"
                        color="grey-6"
                        label="Draft"
                      />
                    </q-item-label>
                    <q-item-label caption>{{ displayUrl(p.url) }}</q-item-label>
                  </q-item-section>
                  <q-item-section side>
                    <div class="row items-center no-wrap q-gutter-sm">
                      <span class="text-body2" data-test="page-views">{{
                        plural(viewsOf(p.id), 'view')
                      }}</span>
                      <q-btn
                        v-if="can('editor')"
                        flat
                        round
                        dense
                        icon="remove_circle_outline"
                        aria-label="Remove from campaign"
                        data-test="remove-page"
                        @click="removePage(p.id)"
                      />
                    </div>
                  </q-item-section>
                </q-item>
              </q-list>
            </q-tab-panel>
          </q-tab-panels>
        </q-card>

        <div class="row q-col-gutter-md">
          <div class="col-12 col-md-4">
            <BreakdownCard
              title="Locations"
              test-id="campaign-countries"
              :rows="rows(report.data.value, 'countries')"
              :loading="report.isLoading.value"
              :label="(r) => countryName(r.value as string | null)"
            />
          </div>
          <div class="col-12 col-md-4">
            <BreakdownCard
              title="Devices"
              test-id="campaign-devices"
              :rows="rows(report.data.value, 'device_types')"
              :loading="report.isLoading.value"
              :label="deviceLabel"
            />
          </div>
          <div class="col-12 col-md-4">
            <BreakdownCard
              title="UTM sources"
              test-id="campaign-sources"
              :rows="rows(report.data.value, 'utm_sources')"
              :loading="report.isLoading.value"
              :label="(r) => (r.value as string | null) ?? 'Not set'"
            />
          </div>
        </div>
      </template>
    </div>

    <CampaignFormDialog v-model="editOpen" :campaign="campaign" @saved="onSaved" />
    <AddMembersDialog
      v-if="campaign"
      v-model="addOpen"
      :kind="addKind"
      :campaign-id="campaign.id"
      :present="addKind === 'qr' ? qrCodes.map((c) => c.id) : pages.map((p) => p.id)"
      @added="onAdded"
    />
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import BreakdownCard from '@/features/analytics/components/BreakdownCard.vue';
import TrendChart from '@/features/analytics/components/TrendChart.vue';
import {
  DEFAULT_FILTERS,
  defaultInterval,
  type Interval,
  type ReportFilters,
} from '@/features/analytics/filters';
import { deviceLabel } from '@/features/analytics/labels';
import { countryName, formatCount, rows, trend } from '@/features/analytics/rows';
import QrImage from '@/features/qr/components/QrImage.vue';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { displayUrl } from '@/shared/format';

import AddMembersDialog, { type MemberKind } from '../components/AddMembersDialog.vue';
import CampaignFormDialog from '../components/CampaignFormDialog.vue';
import { formatCtr, plural, STATUS_COLORS } from '../display';
import {
  campaignStatus,
  dateRange,
  localToday,
  pageRows,
  pageTotals,
  STATUS_LABELS,
} from '../form';
import { useCampaign, useCampaignMutations, useCampaignReport } from '../queries';

const PERIOD_OPTIONS = [
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: '90 days', value: '90d' },
];

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const { can } = useCurrentWorkspace();
const mutations = useCampaignMutations();

const id = computed(() => {
  const v = route.params.id;
  return typeof v === 'string' && v ? v : null;
});
const q = useCampaign(id);
const campaign = computed(() => q.campaign.data.value ?? null);
const status = computed(() =>
  campaign.value ? campaignStatus(campaign.value, localToday()) : null,
);
const links = computed(() => q.links.data.value ?? []);
const qrCodes = computed(() => q.qrCodes.data.value ?? []);
const pages = computed(() => q.pages.data.value ?? []);

const tab = ref<'links' | 'qr' | 'pages'>('links');
const period = ref<'7d' | '30d' | '90d'>('30d');
const filters = computed<ReportFilters>(() => ({ ...DEFAULT_FILTERS, period: period.value }));
const interval = ref<Interval>(defaultInterval(filters.value));
watch(period, () => (interval.value = defaultInterval(filters.value)));
const report = useCampaignReport(id, filters);

const tiles = computed(() => {
  const r = report.data.value;
  const pagesTotal = pageTotals(r);
  return [
    { key: 'total', label: 'Engagements', value: formatCount(r?.totals.total ?? 0) },
    { key: 'clicks', label: 'Clicks', value: formatCount(r?.totals.clicks ?? 0) },
    { key: 'scans', label: 'QR scans', value: formatCount(r?.totals.scans ?? 0) },
    { key: 'views', label: 'Page views', value: formatCount(pagesTotal?.views ?? 0) },
    { key: 'ctr', label: 'Page click-through', value: formatCtr(pagesTotal?.ctr) },
  ];
});

const byLink = computed(
  () => new Map(rows(report.data.value, 'links').map((r) => [r.value as number, r])),
);
const byPage = computed(() => new Map(pageRows(report.data.value).map((r) => [r.value, r])));
const engagementsOf = (linkId: number) => byLink.value.get(linkId)?.total ?? 0;
const scansOf = (linkId: number | null) =>
  linkId == null ? 0 : (byLink.value.get(linkId)?.scans ?? 0);
const viewsOf = (pageId: string) => byPage.value.get(pageId)?.views ?? 0;

const editOpen = ref(false);
function onSaved() {
  $q.notify({ type: 'positive', message: 'Campaign saved' });
}

const addOpen = ref(false);
const addKind = ref<MemberKind>('link');
function openAdd(kind: MemberKind) {
  addKind.value = kind;
  addOpen.value = true;
}
function onAdded() {
  $q.notify({ type: 'positive', message: 'Added to the campaign' });
}

async function run(action: () => Promise<unknown>, done: string) {
  try {
    await action();
    $q.notify({ message: done });
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}

function removeLink(linkId: number) {
  void run(
    () => mutations.removeLink.mutateAsync({ id: id.value!, linkId }),
    'Link removed from the campaign',
  );
}

function removeQr(linkId: number) {
  $q.dialog({
    title: 'Remove this QR code?',
    message:
      'A QR code is in the campaign through its short link, so the link leaves the campaign too. Both keep working.',
    cancel: true,
    ok: { label: 'Remove', color: 'primary', unelevated: true, noCaps: true },
  }).onOk(() => {
    void run(
      () => mutations.removeLink.mutateAsync({ id: id.value!, linkId }),
      'QR code removed from the campaign',
    );
  });
}

function removePage(pageId: string) {
  void run(
    () => mutations.removePage.mutateAsync({ id: id.value!, pageId }),
    'Page removed from the campaign',
  );
}

function confirmDelete() {
  const c = campaign.value;
  if (!c) return;
  $q.dialog({
    title: 'Delete this campaign?',
    message: `"${c.name}" goes away. Its links, QR codes and pages stay and keep working, and so do their analytics.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Delete', color: 'negative', unelevated: true, noCaps: true },
  }).onOk(() => {
    mutations.remove.mutate(c.id, {
      onSuccess: () => {
        $q.notify({ message: 'Campaign deleted' });
        void router.push({ name: 'campaigns' });
      },
      onError: (err) => $q.notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>

<style scoped>
.details-page {
  max-width: 1120px;
  margin: 0 auto;
}
</style>
