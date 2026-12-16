<template>
  <div class="p-4">
    <div class="mx-auto max-w-280">
      <div class="mb-4 flex items-center gap-2">
        <IconButton label="Back to campaigns" :to="{ name: 'campaigns' }" :tooltip="false">
          <ArrowLeft />
        </IconButton>
        <Skeleton v-if="q.campaign.isLoading.value" class="h-7 w-60" />
        <template v-else-if="campaign">
          <h1 class="truncate text-2xl font-medium" data-test="campaign-title">
            {{ campaign.name }}
          </h1>
          <Badge :class="STATUS_CLASSES[status!]" data-test="campaign-status">
            {{ STATUS_LABELS[status!] }}
          </Badge>
        </template>
        <div class="flex-1" />
        <template v-if="campaign && can('editor')">
          <IconButton
            label="Edit campaign"
            :tooltip="false"
            data-test="details-edit"
            @click="editOpen = true"
          >
            <Pencil />
          </IconButton>
          <IconButton
            label="Delete campaign"
            :tooltip="false"
            class="text-destructive"
            data-test="details-delete"
            @click="confirmDelete"
          >
            <Trash2 />
          </IconButton>
        </template>
      </div>

      <Alert v-if="q.campaign.isError.value" variant="destructive">
        <AlertDescription>{{ errorMessage(q.campaign.error.value) }}</AlertDescription>
      </Alert>

      <template v-else-if="campaign">
        <div class="text-muted-foreground mb-1 text-sm">{{ dateRange(campaign) }}</div>
        <div v-if="campaign.description" class="mb-4 text-sm" data-test="campaign-description">
          {{ campaign.description }}
        </div>

        <div class="my-4 flex items-center gap-2">
          <h2 class="flex-1 text-lg font-medium">Performance</h2>
          <ButtonToggle v-model="period" :options="PERIOD_OPTIONS" data-test="details-period" />
          <Button as-child variant="ghost" size="sm" class="text-primary">
            <router-link :to="{ name: 'analytics', query: { campaign_id: campaign.id, period } }"
              >Open in Analytics</router-link
            >
          </Button>
        </div>

        <div class="mb-4 grid grid-cols-2 gap-4 md:grid-cols-5" data-test="campaign-kpis">
          <Card
            v-for="t in tiles"
            :key="t.key"
            class="gap-1 py-4 shadow-none"
            :data-test="`kpi-${t.key}`"
          >
            <CardContent class="px-4">
              <div class="text-muted-foreground text-xs">{{ t.label }}</div>
              <Skeleton v-if="report.isLoading.value" class="mt-1 h-9 w-1/2" />
              <div v-else class="text-3xl font-medium" data-test="kpi-value">{{ t.value }}</div>
            </CardContent>
          </Card>
        </div>

        <Card class="mb-4 p-4 shadow-none">
          <TrendChart
            v-model:interval="interval"
            :points="trend(report.data.value)"
            :loading="report.isFetching.value"
          />
        </Card>

        <Card class="mb-4 gap-0 py-0 shadow-none">
          <Tabs :model-value="tab" @update:model-value="setTab">
            <TabsList class="h-auto w-full justify-start rounded-none border-b bg-transparent p-0">
              <TabsTrigger value="links" class="rounded-none" data-test="tab-links">
                {{ `Links (${links.length})` }}
              </TabsTrigger>
              <TabsTrigger value="qr" class="rounded-none" data-test="tab-qr">
                {{ `QR codes (${qrCodes.length})` }}
              </TabsTrigger>
              <TabsTrigger value="pages" class="rounded-none" data-test="tab-pages">
                {{ `Pages (${pages.length})` }}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="links" class="mt-0">
              <div v-if="can('editor')" class="flex justify-end p-2">
                <Button
                  variant="ghost"
                  class="text-primary"
                  data-test="add-link"
                  @click="openAdd('link')"
                >
                  <Plus /> Add link
                </Button>
              </div>
              <ul class="divide-y" data-test="campaign-links">
                <li v-if="!links.length" class="text-muted-foreground p-4">
                  No links yet. Add links to track them together.
                </li>
                <li
                  v-for="l in links"
                  :key="l.id"
                  class="flex items-center gap-2 p-4"
                  data-test="campaign-link"
                >
                  <div class="min-w-0 flex-1">
                    <router-link
                      class="text-primary hover:underline"
                      :to="{ name: 'link-details', params: { id: l.id } }"
                      >{{ l.title || displayUrl(l.destination) }}</router-link
                    >
                    <div class="text-muted-foreground text-xs">{{ displayUrl(l.short_url) }}</div>
                  </div>
                  <span class="text-sm" data-test="link-engagements">{{
                    plural(engagementsOf(l.id), 'engagement')
                  }}</span>
                  <IconButton
                    v-if="can('editor')"
                    label="Remove from campaign"
                    size="icon-sm"
                    :tooltip="false"
                    data-test="remove-link"
                    @click="removeLink(l.id)"
                  >
                    <MinusCircle />
                  </IconButton>
                </li>
              </ul>
            </TabsContent>

            <TabsContent value="qr" class="mt-0">
              <div v-if="can('editor')" class="flex justify-end p-2">
                <Button
                  variant="ghost"
                  class="text-primary"
                  data-test="add-qr"
                  @click="openAdd('qr')"
                >
                  <Plus /> Add QR codes
                </Button>
              </div>
              <ul class="divide-y" data-test="campaign-qr-codes">
                <li v-if="!qrCodes.length" class="text-muted-foreground p-4">
                  No QR codes yet. A website QR code joins with its short link.
                </li>
                <li
                  v-for="code in qrCodes"
                  :key="code.id"
                  class="flex items-center gap-3 p-4"
                  data-test="campaign-qr"
                >
                  <QrImage :qr="code" :size="48" />
                  <div class="min-w-0 flex-1">
                    <div>{{ code.title || 'Untitled QR code' }}</div>
                    <div class="text-muted-foreground text-xs">
                      {{ displayUrl(code.encoded_text) }}
                    </div>
                  </div>
                  <span class="text-sm" data-test="qr-scans">{{
                    plural(scansOf(code.link_id), 'scan')
                  }}</span>
                  <IconButton
                    v-if="can('editor') && code.link_id != null"
                    label="Remove from campaign"
                    size="icon-sm"
                    :tooltip="false"
                    data-test="remove-qr"
                    @click="removeQr(code.link_id)"
                  >
                    <MinusCircle />
                  </IconButton>
                </li>
              </ul>
            </TabsContent>

            <TabsContent value="pages" class="mt-0">
              <div v-if="can('editor')" class="flex justify-end p-2">
                <Button
                  variant="ghost"
                  class="text-primary"
                  data-test="add-page"
                  @click="openAdd('page')"
                >
                  <Plus /> Add pages
                </Button>
              </div>
              <ul class="divide-y" data-test="campaign-pages">
                <li v-if="!pages.length" class="text-muted-foreground p-4">
                  No pages yet. Add a page to count its views here.
                </li>
                <li
                  v-for="p in pages"
                  :key="p.id"
                  class="flex items-center gap-2 p-4"
                  data-test="campaign-page"
                >
                  <div class="min-w-0 flex-1">
                    <router-link
                      class="text-primary hover:underline"
                      :to="{ name: 'page-analytics', params: { id: p.id } }"
                      >{{ p.title }}</router-link
                    >
                    <Badge v-if="p.state === 'draft'" variant="secondary" class="ml-2">Draft</Badge>
                    <div class="text-muted-foreground text-xs">{{ displayUrl(p.url) }}</div>
                  </div>
                  <span class="text-sm" data-test="page-views">{{
                    plural(viewsOf(p.id), 'view')
                  }}</span>
                  <IconButton
                    v-if="can('editor')"
                    label="Remove from campaign"
                    size="icon-sm"
                    :tooltip="false"
                    data-test="remove-page"
                    @click="removePage(p.id)"
                  >
                    <MinusCircle />
                  </IconButton>
                </li>
              </ul>
            </TabsContent>
          </Tabs>
        </Card>

        <div class="grid gap-4 md:grid-cols-3">
          <BreakdownCard
            title="Locations"
            test-id="campaign-countries"
            :rows="rows(report.data.value, 'countries')"
            :loading="report.isLoading.value"
            :label="(r) => countryName(r.value as string | null)"
          />
          <BreakdownCard
            title="Devices"
            test-id="campaign-devices"
            :rows="rows(report.data.value, 'device_types')"
            :loading="report.isLoading.value"
            :label="deviceLabel"
          />
          <BreakdownCard
            title="UTM sources"
            test-id="campaign-sources"
            :rows="rows(report.data.value, 'utm_sources')"
            :loading="report.isLoading.value"
            :label="(r) => (r.value as string | null) ?? 'Not set'"
          />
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
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, MinusCircle, Pencil, Plus, Trash2 } from '@lucide/vue';

import ButtonToggle from '@/components/ButtonToggle.vue';
import IconButton from '@/components/IconButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { confirmDialog, notify } from '@/lib/dialogs';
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
import { formatCtr, plural, STATUS_CLASSES } from '../display';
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
function setTab(v: string | number) {
  tab.value = v as 'links' | 'qr' | 'pages';
}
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
  notify({ type: 'positive', message: 'Campaign saved' });
}

const addOpen = ref(false);
const addKind = ref<MemberKind>('link');
function openAdd(kind: MemberKind) {
  addKind.value = kind;
  addOpen.value = true;
}
function onAdded() {
  notify({ type: 'positive', message: 'Added to the campaign' });
}

async function run(action: () => Promise<unknown>, done: string) {
  try {
    await action();
    notify({ message: done });
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}

function removeLink(linkId: number) {
  void run(
    () => mutations.removeLink.mutateAsync({ id: id.value!, linkId }),
    'Link removed from the campaign',
  );
}

function removeQr(linkId: number) {
  confirmDialog({
    title: 'Remove this QR code?',
    message:
      'A QR code is in the campaign through its short link, so the link leaves the campaign too. Both keep working.',
    ok: { label: 'Remove' },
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
  confirmDialog({
    title: 'Delete this campaign?',
    message: `"${c.name}" goes away. Its links, QR codes and pages stay and keep working, and so do their analytics.`,
    persistent: true,
    ok: { label: 'Delete', destructive: true },
  }).onOk(() => {
    mutations.remove.mutate(c.id, {
      onSuccess: () => {
        notify({ message: 'Campaign deleted' });
        void router.push({ name: 'campaigns' });
      },
      onError: (err) => notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>
