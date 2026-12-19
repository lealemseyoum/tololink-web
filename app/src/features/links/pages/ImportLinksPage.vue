<template>
  <div class="p-4">
    <div class="mx-auto max-w-240">
      <Button as-child variant="ghost" size="sm">
        <router-link :to="{ name: 'links' }"><ArrowLeft /> Links</router-link>
      </Button>
      <h1 class="mt-2 text-2xl font-medium">Import links</h1>
      <p class="text-muted-foreground mt-1 mb-4 text-sm">
        Make many links at once from a CSV file, for example one per SMS recipient, or bring the
        export of another shortener. Each row becomes a ToloLink link. Short links you have
        elsewhere keep working where they are.
      </p>

      <Alert v-if="locked" class="mb-4" data-test="import-locked">
        <AlertDescription>
          <span
            >Importing links is on paid plans.
            <router-link class="text-primary hover:underline" :to="{ name: 'settings-plan' }"
              >See plans</router-link
            ></span
          >
        </AlertDescription>
      </Alert>
      <Card class="mb-4 shadow-none">
        <CardContent class="grid gap-4">
          <FormField #default="{ id }" label="CSV file">
            <div class="flex items-center gap-1">
              <Input
                :id="id"
                ref="fileInput"
                type="file"
                accept=".csv,text/csv"
                data-test="import-file"
                @change="onFile"
              />
              <Button
                v-if="file"
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Clear file"
                @click="reset"
              >
                <X />
              </Button>
            </div>
          </FormField>
          <div class="text-muted-foreground text-xs">
            The first line names the columns. ToloLink looks for the long URL (for example
            <code>long_url</code>), the back-half (<code>back_half</code>, or <code>link</code> with
            a whole short link), <code>title</code>, <code>tags</code>,
            <code>external_id</code> (your own reference), <code>ios_destination</code>,
            <code>android_destination</code>, the UTM fields (<code>utm_source</code>) and custom
            parameters (<code>param:ref</code>). Only the long URL is needed.
          </div>
          <Alert v-if="parseError" variant="destructive" data-test="import-error">
            <AlertDescription>{{ parseError }}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      <Card
        v-if="parsed && !parseError && !result"
        class="gap-0 py-0 shadow-none"
        data-test="import-preview"
      >
        <div class="flex items-center gap-4 p-4">
          <div class="flex-1">
            <div class="font-medium" data-test="import-count">
              {{ parsed.rows.length }} {{ parsed.rows.length === 1 ? 'link' : 'links' }} ready
            </div>
            <div v-if="parsed.skipped.length" class="text-muted-foreground text-xs">
              {{ parsed.skipped.length }}
              {{ parsed.skipped.length === 1 ? 'line' : 'lines' }} will be skipped:
              <template v-for="(s, i) in parsed.skipped.slice(0, 5)" :key="s.line"
                >{{ i ? '; ' : '' }}line {{ s.line }} ({{ s.reason }})</template
              >{{ parsed.skipped.length > 5 ? '; …' : '' }}
            </div>
            <div
              v-if="parsed.unused.length"
              class="text-muted-foreground text-xs"
              data-test="import-unused"
            >
              {{ parsed.unused.length === 1 ? 'Column' : 'Columns' }} not used:
              {{ parsed.unused.join(', ') }}
            </div>
          </div>
          <label class="flex items-center gap-2 text-sm">
            <Switch v-model="keepBackHalf" data-test="keep-back-half" /> Keep back-halves
          </label>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Line</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead>Back-half</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Tags</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow
              v-for="row in parsed.rows.slice(0, PREVIEW)"
              :key="row.line"
              data-test="import-row"
            >
              <TableCell>{{ row.line }}</TableCell>
              <TableCell class="max-w-70 truncate">{{ row.destination }}</TableCell>
              <TableCell>{{ keepBackHalf && row.backHalf ? row.backHalf : 'new' }}</TableCell>
              <TableCell>{{ row.title }}</TableCell>
              <TableCell>{{ row.tags.join(', ') }}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <div v-if="parsed.rows.length > PREVIEW" class="text-muted-foreground p-4 text-xs">
          And {{ parsed.rows.length - PREVIEW }} more.
        </div>
        <div v-if="limit != null && parsed.rows.length > limit" class="px-4 pb-4">
          <Alert data-test="import-limit">
            <AlertDescription>
              Your plan allows {{ limit }} new links a month, so the import stops when you reach it.
            </AlertDescription>
          </Alert>
        </div>
        <div class="flex items-center justify-end gap-4 p-4">
          <Progress
            v-if="running"
            :model-value="(100 * done) / parsed.rows.length"
            class="flex-1"
          />
          <LoadingButton
            :loading="running"
            :disabled="!parsed.rows.length || !can('editor') || locked"
            data-test="import-start"
            @click="start"
          >
            {{ `Import ${parsed.rows.length} ${parsed.rows.length === 1 ? 'link' : 'links'}` }}
          </LoadingButton>
        </div>
      </Card>

      <Card v-if="result" class="gap-0 py-0 shadow-none" data-test="import-result">
        <div class="p-4">
          <div class="font-medium" data-test="import-summary">{{ summary }}</div>
          <div v-if="result.stopped" class="text-destructive mt-1">{{ result.stopped }}</div>
        </div>
        <ul v-if="result.renamed.length || result.failed.length" class="divide-y border-t text-sm">
          <li v-for="r in result.renamed" :key="`r${r.line}`" class="px-4 py-2">
            Line {{ r.line }}: "{{ r.backHalf }}" was taken, so the link got a new back-half.
          </li>
          <li
            v-for="f in result.failed.slice(0, 50)"
            :key="`f${f.line}`"
            class="text-destructive px-4 py-2"
            data-test="import-failed"
          >
            Line {{ f.line }}: {{ f.reason }}
          </li>
        </ul>
        <div class="flex justify-end gap-2 p-4">
          <Button variant="ghost" @click="reset">Import another file</Button>
          <Button variant="outline" data-test="import-download" @click="downloadResults">
            <Download /> Download results
          </Button>
          <Button as-child><router-link :to="{ name: 'links' }">View links</router-link></Button>
        </div>
      </Card>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, Download, X } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { computed, ref } from 'vue';

import { useEntitlements } from '@/features/billing/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { saveBlob } from '@/shared/saveBlob';

import {
  readImport,
  resultsCsv,
  runImport,
  type ImportResult,
  type ParsedImport,
} from '../importCsv';
import { useLinkMutations } from '../queries';

const PREVIEW = 20;

const { can } = useCurrentWorkspace();
const { createMany } = useLinkMutations();
const entitlements = useEntitlements();
const limit = computed(() => entitlements.data.value?.limits['links.per_month'] ?? null);

const locked = computed(() => entitlements.data.value?.capabilities['links.bulk'] === false);

const file = ref<File | null>(null);
const parsed = ref<ParsedImport | null>(null);
const parseError = ref('');
const keepBackHalf = ref<boolean>(true);
const running = ref(false);
const done = ref(0);
const result = ref<ImportResult | null>(null);

const MAX_FILE_SIZE = 5_000_000;
const fileInput = ref<{ $el: HTMLInputElement } | null>(null);

function onFile(event: Event) {
  const f = (event.target as HTMLInputElement).files?.[0] ?? null;
  if (f && f.size > MAX_FILE_SIZE) {
    file.value = null;
    parsed.value = null;
    result.value = null;
    (event.target as HTMLInputElement).value = '';
    parseError.value = 'Choose a CSV file of 5 MB or less.';
    return;
  }
  file.value = f;
  void read(f);
}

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
      (bodies) => createMany.mutateAsync(bodies),
      (n) => (done.value = n),
    );
  } finally {
    running.value = false;
  }
}

function downloadResults() {
  if (!parsed.value || !result.value) return;
  const csv = resultsCsv(parsed.value.rows, result.value);
  const name = file.value?.name.replace(/\.csv$/i, '') || 'links';
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${name}-results.csv`);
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
  if (fileInput.value?.$el) fileInput.value.$el.value = '';
  parseError.value = '';
  file.value = null;
  parsed.value = null;
  result.value = null;
}
</script>
