<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <LoadingButton variant="outline" class="text-primary" :loading="busy" data-test="export">
        <Download /> Export <ChevronDown class="opacity-60" />
      </LoadingButton>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="min-w-65">
      <DropdownMenuItem
        v-for="o in choices"
        :key="o.key"
        :disabled="!o.allowed"
        :data-test="`export-${o.key}`"
        @select="run(o)"
      >
        <div class="flex flex-col">
          <span>{{ o.label }}</span>
          <span v-if="!o.allowed" class="text-muted-foreground text-xs"
            >Not included in your plan</span
          >
        </div>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { ChevronDown, Download } from '@lucide/vue';

import LoadingButton from '@/components/LoadingButton.vue';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { notifyProgress } from '@/lib/dialogs';
import { computed, ref } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import { useEntitlements } from '@/features/billing/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { saveBlob } from '@/shared/saveBlob';

import { downloadExport, getExport, requestExport, type ExportRequest } from '../api';
import { toApiQuery, viewerTimeZone, type ReportFilters } from '../filters';

const props = defineProps<{ filters: ReportFilters }>();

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
  const note = notifyProgress('Preparing your export…');
  try {
    let job = await requestExport(ws, choice.body());
    for (let wait = 500; job.status === 'pending'; wait = Math.min(wait * 1.5, 4000)) {
      await sleep(wait);
      job = await getExport(ws, job.id);
    }
    if (job.status === 'failed') throw new Error(job.error ?? 'The export failed.');
    saveBlob(await downloadExport(ws, job.id), job.filename ?? `tololink-export.${job.format}`);
    note.done('Export downloaded');
  } catch (err) {
    const message =
      err instanceof ApiError && err.code === 'capability_missing'
        ? 'Your plan does not include this export.'
        : errorMessage(err);
    note.fail(message);
  } finally {
    busy.value = false;
  }
}
</script>
