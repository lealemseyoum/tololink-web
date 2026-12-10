<template>
  <q-page padding>
    <div class="import-page">
      <q-btn flat dense no-caps icon="arrow_back" label="Links" :to="{ name: 'links' }" />
      <div class="text-h5 q-mt-sm">Import links</div>
      <p class="text-body2 text-grey-8 q-mt-xs">
        Moving from another shortener? Upload its CSV export. Each row becomes a ToloLink link with
        the same destination, title and tags. Your old short links keep working where they are.
      </p>

      <q-card flat bordered class="q-mb-md">
        <q-card-section class="q-gutter-md">
          <q-file
            v-model="file"
            outlined
            accept=".csv,text/csv"
            label="CSV file"
            clearable
            :max-file-size="5_000_000"
            data-test="import-file"
            @update:model-value="read"
            @rejected="parseError = 'Choose a CSV file of 5 MB or less.'"
          >
            <template #prepend><q-icon name="upload_file" /></template>
          </q-file>
          <div class="text-caption text-grey-7">
            The first line names the columns. ToloLink looks for the long URL (for example
            <code>long_url</code>), the short link (<code>link</code>), <code>title</code> and
            <code>tags</code>.
          </div>
          <q-banner
            v-if="parseError"
            class="bg-red-1 text-negative"
            rounded
            data-test="import-error"
          >
            {{ parseError }}
          </q-banner>
        </q-card-section>
      </q-card>

      <q-card v-if="parsed && !parseError && !result" flat bordered data-test="import-preview">
        <q-card-section class="row items-center">
          <div>
            <div class="text-subtitle1" data-test="import-count">
              {{ parsed.rows.length }} {{ parsed.rows.length === 1 ? 'link' : 'links' }} ready
            </div>
            <div v-if="parsed.skipped.length" class="text-caption text-grey-7">
              {{ parsed.skipped.length }}
              {{ parsed.skipped.length === 1 ? 'line has' : 'lines have' }}
              no long URL and will be skipped.
            </div>
          </div>
          <q-space />
          <q-toggle v-model="keepBackHalf" label="Keep back-halves" data-test="keep-back-half" />
        </q-card-section>
        <q-markup-table flat dense separator="horizontal" wrap-cells>
          <thead>
            <tr>
              <th class="text-left">Line</th>
              <th class="text-left">Destination</th>
              <th class="text-left">Back-half</th>
              <th class="text-left">Title</th>
              <th class="text-left">Tags</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in parsed.rows.slice(0, PREVIEW)" :key="row.line" data-test="import-row">
              <td>{{ row.line }}</td>
              <td class="ellipsis" style="max-width: 280px">{{ row.destination }}</td>
              <td>{{ keepBackHalf && row.backHalf ? row.backHalf : 'new' }}</td>
              <td>{{ row.title }}</td>
              <td>{{ row.tags.join(', ') }}</td>
            </tr>
          </tbody>
        </q-markup-table>
        <q-card-section v-if="parsed.rows.length > PREVIEW" class="text-caption text-grey-7">
          And {{ parsed.rows.length - PREVIEW }} more.
        </q-card-section>
        <q-card-section v-if="limit != null && parsed.rows.length > limit" class="q-pt-none">
          <q-banner class="bg-orange-1" rounded data-test="import-limit">
            Your plan allows {{ limit }} new links a month, so the import stops when you reach it.
          </q-banner>
        </q-card-section>
        <q-card-actions align="right" class="q-pa-md">
          <q-linear-progress
            v-if="running"
            :value="done / parsed.rows.length"
            class="col q-mr-md"
            rounded
            size="8px"
          />
          <q-btn
            color="primary"
            unelevated
            no-caps
            :label="`Import ${parsed.rows.length} ${parsed.rows.length === 1 ? 'link' : 'links'}`"
            :disable="!parsed.rows.length || !can('editor')"
            :loading="running"
            data-test="import-start"
            @click="start"
          />
        </q-card-actions>
      </q-card>

      <q-card v-if="result" flat bordered data-test="import-result">
        <q-card-section>
          <div class="text-subtitle1" data-test="import-summary">{{ summary }}</div>
          <div v-if="result.stopped" class="text-negative q-mt-xs">{{ result.stopped }}</div>
        </q-card-section>
        <q-list v-if="result.renamed.length || result.failed.length" dense separator>
          <q-item v-for="r in result.renamed" :key="`r${r.line}`">
            <q-item-section>
              Line {{ r.line }}: "{{ r.backHalf }}" was taken, so the link got a new back-half.
            </q-item-section>
          </q-item>
          <q-item
            v-for="f in result.failed.slice(0, 50)"
            :key="`f${f.line}`"
            data-test="import-failed"
          >
            <q-item-section class="text-negative">Line {{ f.line }}: {{ f.reason }}</q-item-section>
          </q-item>
        </q-list>
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Import another file" @click="reset" />
          <q-btn color="primary" unelevated no-caps label="View links" :to="{ name: 'links' }" />
        </q-card-actions>
      </q-card>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

import { useEntitlements } from '@/features/billing/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import { readImport, runImport, type ImportResult, type ParsedImport } from '../importCsv';
import { useLinkMutations } from '../queries';

const PREVIEW = 20;

const { can } = useCurrentWorkspace();
const { create } = useLinkMutations();
const entitlements = useEntitlements();
const limit = computed(() => entitlements.data.value?.limits['links.per_month'] ?? null);

const file = ref<File | null>(null);
const parsed = ref<ParsedImport | null>(null);
const parseError = ref('');
const keepBackHalf = ref(true);
const running = ref(false);
const done = ref(0);
const result = ref<ImportResult | null>(null);

async function read(f: File | null) {
  parsed.value = null;
  parseError.value = '';
  result.value = null;
  if (!f) return;
  const parsedFile = readImport(await f.text());
  if (parsedFile.error) parseError.value = parsedFile.error;
  else if (!parsedFile.rows.length) parseError.value = 'No links found in this file.';
  parsed.value = parsedFile;
}

async function start() {
  if (!parsed.value) return;
  running.value = true;
  done.value = 0;
  try {
    result.value = await runImport(
      parsed.value.rows,
      keepBackHalf.value,
      (body) => create.mutateAsync(body),
      (n) => (done.value = n),
    );
  } finally {
    running.value = false;
  }
}

const summary = computed(() => {
  const r = result.value;
  if (!r) return '';
  const n = (k: number) => `${k} ${k === 1 ? 'link' : 'links'}`;
  const parts = [`${n(r.created)} imported`];
  if (r.failed.length) parts.push(`${r.failed.length} not imported`);
  if (parsed.value?.skipped.length) parts.push(`${parsed.value.skipped.length} skipped`);
  return parts.join(', ') + '.';
});

function reset() {
  file.value = null;
  parsed.value = null;
  result.value = null;
}
</script>

<style scoped>
.import-page {
  max-width: 960px;
  margin: 0 auto;
}
</style>
