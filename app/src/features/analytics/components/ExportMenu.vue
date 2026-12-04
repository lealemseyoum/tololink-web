<template>
  <q-btn-dropdown
    outline
    no-caps
    color="primary"
    icon="download"
    label="Export"
    :loading="busy"
    data-test="export"
  >
    <q-list style="min-width: 260px">
      <q-item
        v-for="o in choices"
        :key="o.key"
        v-close-popup
        clickable
        :disable="!o.allowed"
        :data-test="`export-${o.key}`"
        @click="run(o)"
      >
        <q-item-section>
          <q-item-label>{{ o.label }}</q-item-label>
          <q-item-label v-if="!o.allowed" caption>Not included in your plan</q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import { useEntitlements } from '@/features/billing/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { saveBlob } from '@/shared/saveBlob';

import { downloadExport, getExport, requestExport, type ExportRequest } from '../api';
import { toApiQuery, viewerTimeZone, type ReportFilters } from '../filters';

const props = defineProps<{ filters: ReportFilters }>();

const $q = useQuasar();
const store = useWorkspaceStore();
const entitlements = useEntitlements();
const busy = ref(false);

const can = (format: 'xlsx' | 'csv') =>
  entitlements.data.value?.capabilities[`export.${format}`] === true;

interface Choice {
  key: string;
  label: string;
  allowed: boolean;
  body: () => ExportRequest;
}

const choices = computed<Choice[]>(() => {
  const filters = () => {
    const { period, tz, ...rest } = toApiQuery(props.filters, viewerTimeZone());
    return { period, tz, ...rest };
  };
  return [
    {
      key: 'report-xlsx',
      label: 'Full report (Excel)',
      allowed: can('xlsx'),
      body: () => ({ kind: 'report', format: 'xlsx', report: 'full', filters: filters() }),
    },
    {
      key: 'report-csv',
      label: 'Overview (CSV)',
      allowed: can('csv'),
      body: () => ({ kind: 'report', format: 'csv', report: 'overview', filters: filters() }),
    },
    {
      key: 'links-xlsx',
      label: 'All links with totals (Excel)',
      allowed: can('xlsx'),
      body: () => ({ kind: 'links', format: 'xlsx' }),
    },
    {
      key: 'links-csv',
      label: 'All links with totals (CSV)',
      allowed: can('csv'),
      body: () => ({ kind: 'links', format: 'csv' }),
    },
  ];
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Exports are built in the background: request, poll until ready, then download. */
async function run(choice: Choice) {
  const ws = store.currentId;
  if (!ws) return;
  busy.value = true;
  const note = $q.notify({
    group: false,
    spinner: true,
    timeout: 0,
    message: 'Preparing your export…',
  });
  try {
    let job = await requestExport(ws, choice.body());
    for (let wait = 500; job.status === 'pending'; wait = Math.min(wait * 1.5, 4000)) {
      await sleep(wait);
      job = await getExport(ws, job.id);
    }
    if (job.status === 'failed') throw new Error(job.error ?? 'The export failed.');
    saveBlob(await downloadExport(ws, job.id), job.filename ?? `tololink-export.${job.format}`);
    note({ spinner: false, icon: 'done', timeout: 2000, message: 'Export downloaded' });
  } catch (err) {
    const message =
      err instanceof ApiError && err.code === 'capability_missing'
        ? 'Your plan does not include this export.'
        : errorMessage(err);
    note({ spinner: false, type: 'negative', timeout: 4000, message });
  } finally {
    busy.value = false;
  }
}
</script>
