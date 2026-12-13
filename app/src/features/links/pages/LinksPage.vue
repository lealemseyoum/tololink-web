<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h5">Links</div>
      <q-space />
      <q-btn
        v-if="can('editor')"
        flat
        no-caps
        color="primary"
        icon="upload_file"
        label="Import"
        class="q-mr-sm"
        :to="{ name: 'links-import' }"
        data-test="import-links"
      />
      <q-btn
        v-if="can('editor')"
        color="primary"
        unelevated
        no-caps
        icon="add"
        label="Create link"
        data-test="create-link"
        :to="{ name: 'link-create' }"
      />
    </div>

    <div class="row q-col-gutter-sm items-center q-mb-md">
      <div class="col-12 col-sm-6">
        <q-input
          v-model="search"
          outlined
          dense
          clearable
          debounce="300"
          placeholder="Search title, URL or back-half"
          data-test="search"
        >
          <template #prepend><q-icon name="search" /></template>
        </q-input>
      </div>
      <div class="col-6 col-sm-3">
        <q-input
          v-model="tag"
          outlined
          dense
          clearable
          debounce="300"
          placeholder="Tag"
          maxlength="50"
        >
          <template #prepend><q-icon name="sell" /></template>
        </q-input>
      </div>
      <div class="col-6 col-sm-3">
        <q-select
          v-model="show"
          outlined
          dense
          emit-value
          map-options
          :options="[
            { label: 'Show: Active', value: 'active' },
            { label: 'Show: Archived', value: 'archived' },
          ]"
          aria-label="Which links to show"
          data-test="show-filter"
        />
      </div>
    </div>

    <div class="row items-center q-gutter-sm q-mb-sm bulk-bar" data-test="bulk-bar">
      <q-checkbox
        :model-value="allState"
        dense
        :disable="!items.length"
        aria-label="Select all loaded links"
        data-test="select-all"
        @update:model-value="selectAll"
      />
      <span class="text-body2 text-grey-8" data-test="selected-count"
        >{{ selected.size }} selected</span
      >
      <q-btn
        flat
        dense
        no-caps
        icon="download"
        label="Export"
        :disable="!selected.size"
        data-test="bulk-export"
        @click="exportSelected"
      />
      <template v-if="can('editor')">
        <q-btn
          flat
          dense
          no-caps
          :icon="archived ? 'unarchive' : 'archive'"
          :label="archived ? 'Restore' : 'Archive'"
          :disable="!selected.size"
          :loading="bulkBusy"
          data-test="bulk-archive"
          @click="archiveSelected"
        />
        <q-btn
          flat
          dense
          no-caps
          icon="sell"
          label="Tag"
          :disable="!selected.size"
          :loading="bulkBusy"
          data-test="bulk-tag"
          @click="tagSelected"
        />
        <q-btn
          flat
          dense
          no-caps
          icon="campaign"
          label="Add to campaign"
          :disable="!selected.size"
          data-test="bulk-campaign"
          @click="openCampaign(selectedLinks)"
        />
      </template>
    </div>

    <q-banner v-if="links.isError.value" class="bg-red-1 text-negative" rounded>{{
      errorMessage(links.error.value)
    }}</q-banner>

    <q-card v-else flat bordered>
      <q-list separator>
        <template v-if="links.isLoading.value">
          <q-item v-for="n in 3" :key="n"
            ><q-item-section
              ><q-skeleton type="text" /><q-skeleton type="text" width="50%" /></q-item-section
          ></q-item>
        </template>
        <LinkItem
          v-for="link in items"
          :key="link.id"
          :link="link"
          :can-edit="can('editor')"
          :can-delete="can('admin')"
          :selected="selected.has(link.id)"
          @select="toggleSelect"
          @edit="openEdit"
          @archive="toggleArchive"
          @delete="confirmDelete"
          @campaign="(l: Link) => openCampaign([l])"
        />
        <q-item v-if="!links.isLoading.value && !items.length" data-test="empty">
          <q-item-section class="text-center text-grey-7 q-pa-lg">
            {{ emptyText }}
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <div v-if="links.hasNextPage.value" class="row justify-center q-mt-md">
      <q-btn
        outline
        no-caps
        color="primary"
        label="Load more"
        :loading="links.isFetchingNextPage.value"
        @click="links.fetchNextPage()"
      />
    </div>
    <EndOfList v-else-if="items.length && !links.isLoading.value" what="links" />

    <LinkFormDialog v-model="dialogOpen" :link="editing" @saved="onSaved" />
    <AddToCampaignDialog
      v-model="campaignOpen"
      :link-ids="campaignLinks.map((l) => l.id)"
      :subject="campaignSubject"
      @added="onAddedToCampaign"
    />
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { Link } from '@/api/types';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { copyText } from '@/shared/clipboard';
import EndOfList from '@/shared/components/EndOfList.vue';
import { saveBlob } from '@/shared/saveBlob';

import AddToCampaignDialog from '@/features/campaigns/components/AddToCampaignDialog.vue';
import type { Campaign } from '@/api/types';

import LinkFormDialog from '../components/LinkFormDialog.vue';
import { addTag, linksToCsv } from '../bulk';
import LinkItem from '../components/LinkItem.vue';
import { useLinkMutations, useLinks } from '../queries';

const $q = useQuasar();
const { can } = useCurrentWorkspace();
const mutations = useLinkMutations();

const route = useRoute();
const queryText = () => (typeof route.query.q === 'string' ? route.query.q : '');
const search = ref<string | null>(queryText());
// The top bar's search sends people here with ?q=.
watch(
  () => route.query.q,
  () => (search.value = queryText()),
);
const tag = ref<string | null>('');
const show = ref<'active' | 'archived'>('active');
const archived = computed(() => show.value === 'archived');
const links = useLinks(() => ({
  q: search.value ?? '',
  tag: tag.value ?? '',
  archived: archived.value,
}));
const items = computed(() => links.data.value?.pages.flatMap((p) => p.links) ?? []);

const emptyText = computed(() => {
  if (search.value || tag.value) return 'No links match.';
  if (archived.value) return 'No archived links.';
  return can('editor') ? 'No links yet. Create your first one.' : 'No links yet.';
});

const selected = ref(new Set<number>());
const selectedLinks = computed(() => items.value.filter((l) => selected.value.has(l.id)));
watch([search, tag, show], () => (selected.value = new Set()));
const allState = computed(() => {
  if (!selected.value.size) return false;
  return selected.value.size === items.value.length ? true : null;
});

function toggleSelect(link: Link, on: boolean) {
  const next = new Set(selected.value);
  if (on) next.add(link.id);
  else next.delete(link.id);
  selected.value = next;
}

function selectAll(on: boolean | null) {
  selected.value = on ? new Set(items.value.map((l) => l.id)) : new Set();
}

function exportSelected() {
  const csv = linksToCsv(selectedLinks.value);
  saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'tololink-links.csv');
}

const bulkBusy = ref(false);

async function eachSelected(action: (link: Link) => Promise<unknown>, done: string) {
  bulkBusy.value = true;
  let failed = 0;
  for (const link of selectedLinks.value) {
    try {
      await action(link);
    } catch {
      failed++;
    }
  }
  bulkBusy.value = false;
  selected.value = new Set();
  $q.notify(
    failed
      ? { type: 'negative', message: `${done}, but ${failed} could not be changed.` }
      : { message: done },
  );
}

function archiveSelected() {
  const archive = !archived.value;
  const n = selectedLinks.value.length;
  void eachSelected(
    (link) => mutations.archive.mutateAsync({ id: link.id, archived: archive }),
    `${n} ${n === 1 ? 'link' : 'links'} ${archive ? 'archived' : 'restored'}`,
  );
}

function tagSelected() {
  $q.dialog({
    title: 'Add a tag',
    message: `Add a tag to ${selectedLinks.value.length} selected links.`,
    prompt: { model: '', type: 'text', isValid: (v: string) => !!v.trim() && v.length <= 50 },
    cancel: true,
    ok: { label: 'Add tag', color: 'primary', unelevated: true, noCaps: true },
  }).onOk((value: string) => {
    void eachSelected(async (link) => {
      const tags = addTag(link.tags, value);
      if (tags) await mutations.update.mutateAsync({ id: link.id, patch: { tags } });
    }, `Tag "${value.trim()}" added`);
  });
}

const campaignOpen = ref(false);
const campaignLinks = ref<Link[]>([]);
const campaignSubject = computed(() =>
  campaignLinks.value.length === 1
    ? `Add ${campaignLinks.value[0]!.short_url} to a campaign.`
    : `Add ${campaignLinks.value.length} selected links to a campaign.`,
);

function openCampaign(list: Link[]) {
  campaignLinks.value = [...list];
  campaignOpen.value = true;
}

function onAddedToCampaign(c: Campaign) {
  const n = campaignLinks.value.length;
  selected.value = new Set();
  $q.notify({
    type: 'positive',
    message: `${n === 1 ? 'Link' : `${n} links`} added to ${c.name}`,
  });
}

const dialogOpen = ref(false);
const editing = ref<Link | null>(null);

function openEdit(link: Link) {
  editing.value = link;
  dialogOpen.value = true;
}

function onSaved(link: Link) {
  if (editing.value) {
    $q.notify({ type: 'positive', message: 'Link saved' });
  } else {
    void copyText(link.short_url, `Created and copied ${link.short_url}`);
  }
}

async function toggleArchive(link: Link, archive: boolean) {
  try {
    await mutations.archive.mutateAsync({ id: link.id, archived: archive });
    $q.notify({ message: archive ? 'Link archived' : 'Link restored' });
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}

function confirmDelete(link: Link) {
  $q.dialog({
    title: 'Delete this link?',
    message: `${link.short_url} and its QR code stop working for good, including printed copies. Archiving keeps them working while hiding the link.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Delete', color: 'negative', unelevated: true, noCaps: true },
  }).onOk(() => {
    mutations.remove.mutate(link.id, {
      onSuccess: () => $q.notify({ message: 'Link deleted' }),
      onError: (err) => $q.notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>

<style scoped>
.bulk-bar {
  min-height: 36px;
}
</style>
