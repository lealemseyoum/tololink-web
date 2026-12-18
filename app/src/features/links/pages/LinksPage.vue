<template>
  <div class="p-4">
    <PageHeader title="Links">
      <template #actions>
        <Button
          v-if="can('editor')"
          as-child
          variant="ghost"
          class="text-primary"
          data-test="import-links"
        >
          <router-link :to="{ name: 'links-import' }"><FileUp /> Import</router-link>
        </Button>
        <Button v-if="can('editor')" as-child data-test="create-link">
          <router-link :to="{ name: 'link-create' }"><Plus /> Create link</router-link>
        </Button>
      </template>
    </PageHeader>

    <EmptyLanding
      v-if="firstRun"
      :title="can('editor') ? 'Short links you can share and track' : 'No links yet'"
      :lead="landingLead"
      cards-title="Ways to start"
      :cards="can('editor') ? landingCards : []"
    >
      <template #action>
        <Button v-if="can('editor')" as-child size="lg" data-test="empty-create">
          <router-link :to="{ name: 'link-create' }"
            >Create your first link <ArrowRight
          /></router-link>
        </Button>
      </template>
      <template #art><LinkArt /></template>
    </EmptyLanding>
    <p v-if="firstRun" class="text-muted-foreground mt-4 text-sm">
      Looking for archived links?
      <button
        type="button"
        class="text-primary underline underline-offset-2"
        data-test="show-archived"
        @click="setShow('archived')"
      >
        Show archived
      </button>
    </p>

    <div v-if="!firstRun" class="mb-4 grid grid-cols-2 items-center gap-2 sm:grid-cols-12">
      <SearchInput
        v-model="search"
        class="col-span-2 sm:col-span-6"
        :icon="Search"
        placeholder="Search title, URL or back-half"
        data-test="search"
      />
      <SearchInput
        v-model="tag"
        class="sm:col-span-3"
        :icon="Tag"
        placeholder="Tag"
        maxlength="50"
      />
      <Select :model-value="show" @update:model-value="setShow">
        <SelectTrigger
          class="w-full sm:col-span-3"
          aria-label="Which links to show"
          data-test="show-filter"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="active">Show: Active</SelectItem>
          <SelectItem value="archived">Show: Archived</SelectItem>
        </SelectContent>
      </Select>
    </div>

    <div
      v-if="!firstRun"
      class="mb-2 flex min-h-9 flex-wrap items-center gap-2"
      data-test="bulk-bar"
    >
      <Checkbox
        :model-value="allState"
        :disabled="!items.length"
        aria-label="Select all loaded links"
        data-test="select-all"
        @update:model-value="selectAll"
      />
      <span class="text-muted-foreground text-sm" data-test="selected-count"
        >{{ selected.size }} selected</span
      >
      <Button
        variant="ghost"
        size="sm"
        :disabled="!selected.size"
        data-test="bulk-export"
        @click="exportSelected"
      >
        <Download /> Export
      </Button>
      <template v-if="can('editor')">
        <LoadingButton
          variant="ghost"
          size="sm"
          :loading="bulkBusy"
          :disabled="!selected.size"
          data-test="bulk-archive"
          @click="archiveSelected"
        >
          <component :is="archived ? ArchiveRestore : Archive" />
          {{ archived ? 'Restore' : 'Archive' }}
        </LoadingButton>
        <LoadingButton
          variant="ghost"
          size="sm"
          :loading="bulkBusy"
          :disabled="!selected.size"
          data-test="bulk-tag"
          @click="tagSelected"
        >
          <Tag /> Tag
        </LoadingButton>
        <Button
          variant="ghost"
          size="sm"
          :disabled="!selected.size"
          data-test="bulk-campaign"
          @click="openCampaign(selectedLinks)"
        >
          <Megaphone /> Add to campaign
        </Button>
      </template>
    </div>

    <Alert v-if="links.isError.value" variant="destructive">
      <AlertDescription>{{ errorMessage(links.error.value) }}</AlertDescription>
    </Alert>

    <Card v-else-if="!firstRun" class="gap-0 divide-y py-0 shadow-none">
      <template v-if="links.isLoading.value">
        <div v-for="n in 3" :key="n" class="grid gap-2 p-4">
          <Skeleton class="h-4 w-full" /><Skeleton class="h-4 w-1/2" />
        </div>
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
      <div
        v-if="!links.isLoading.value && !items.length"
        class="text-muted-foreground p-6 text-center"
        data-test="empty"
      >
        {{ emptyText }}
      </div>
    </Card>

    <div v-if="links.hasNextPage.value" class="mt-4 flex justify-center">
      <LoadingButton
        variant="outline"
        class="text-primary"
        :loading="links.isFetchingNextPage.value"
        @click="links.fetchNextPage()"
      >
        Load more
      </LoadingButton>
    </div>
    <EndOfList v-else-if="items.length && !links.isLoading.value" what="links" />

    <LinkFormDialog v-model="dialogOpen" :link="editing" @saved="onSaved" />
    <AddToCampaignDialog
      v-model="campaignOpen"
      :link-ids="campaignLinks.map((l) => l.id)"
      :subject="campaignSubject"
      @added="onAddedToCampaign"
    />
  </div>
</template>

<script setup lang="ts">
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  Download,
  FileUp,
  Globe,
  Link as LinkIcon,
  Megaphone,
  Plus,
  QrCode,
  Search,
  Tag,
} from '@lucide/vue';

import LoadingButton from '@/components/LoadingButton.vue';
import SearchInput from '@/components/SearchInput.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { confirmDialog, notify } from '@/lib/dialogs';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { Link } from '@/api/types';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { copyText } from '@/shared/clipboard';
import EmptyLanding, { type EmptyCard } from '@/shared/components/EmptyLanding.vue';
import EndOfList from '@/shared/components/EndOfList.vue';
import PageHeader from '@/shared/components/PageHeader.vue';
import LinkArt from '@/shared/components/LinkArt.vue';
import { saveBlob } from '@/shared/saveBlob';

import AddToCampaignDialog from '@/features/campaigns/components/AddToCampaignDialog.vue';
import type { Campaign } from '@/api/types';

import LinkFormDialog from '../components/LinkFormDialog.vue';
import { addTag, linksToCsv } from '../bulk';
import LinkItem from '../components/LinkItem.vue';
import { useLinkMutations, useLinks } from '../queries';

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
function setShow(v: unknown) {
  show.value = v === 'archived' ? 'archived' : 'active';
}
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

/** Nothing yet, and nothing filtered out: show the landing instead of an empty list. */
const firstRun = computed(
  () =>
    !links.isLoading.value &&
    !links.isError.value &&
    !items.value.length &&
    !search.value &&
    !tag.value &&
    !archived.value,
);
const landingLead = computed(() =>
  can('editor')
    ? 'Turn a long web address into a short tolink.et link. Share it anywhere, change where it goes later, and see who clicks.'
    : 'Your workspace has no links yet. Ask an editor to create the first one.',
);
const landingCards: EmptyCard[] = [
  {
    key: 'create',
    title: 'Shorten a link',
    text: 'Paste a web address, pick a short name people can remember.',
    icon: LinkIcon,
    to: { name: 'link-create' },
    cta: 'Create a link',
  },
  {
    key: 'import',
    title: 'Import many at once',
    text: 'Bring your links from a CSV file instead of typing them in.',
    icon: FileUp,
    to: { name: 'links-import' },
    cta: 'Import a file',
  },
  {
    key: 'qr',
    title: 'Add a QR code',
    text: 'Print it on a flyer or a shop window. Scans count as clicks.',
    icon: QrCode,
    to: { name: 'qr-create' },
    cta: 'Create a QR code',
  },
  {
    key: 'page',
    title: 'Build a link-in-bio page',
    text: 'One page for all your links, contact details or products.',
    icon: Globe,
    to: { name: 'pages-templates' },
    cta: 'Choose a template',
  },
];

const selected = ref(new Set<number>());
const selectedLinks = computed(() => items.value.filter((l) => selected.value.has(l.id)));
watch([search, tag, show], () => (selected.value = new Set()));
const allState = computed<boolean | 'indeterminate'>(() => {
  if (!selected.value.size) return false;
  return selected.value.size === items.value.length ? true : 'indeterminate';
});

function toggleSelect(link: Link, on: boolean) {
  const next = new Set(selected.value);
  if (on) next.add(link.id);
  else next.delete(link.id);
  selected.value = next;
}

function selectAll(on: boolean | 'indeterminate') {
  selected.value = on === true ? new Set(items.value.map((l) => l.id)) : new Set();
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
  notify(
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
  confirmDialog({
    title: 'Add a tag',
    message: `Add a tag to ${selectedLinks.value.length} selected links.`,
    prompt: { model: '', type: 'text', isValid: (v: string) => !!v.trim() && v.length <= 50 },
    ok: { label: 'Add tag' },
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
  notify({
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
    notify({ type: 'positive', message: 'Link saved' });
  } else {
    void copyText(link.short_url, `Created and copied ${link.short_url}`);
  }
}

async function toggleArchive(link: Link, archive: boolean) {
  try {
    await mutations.archive.mutateAsync({ id: link.id, archived: archive });
    notify({ message: archive ? 'Link archived' : 'Link restored' });
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}

function confirmDelete(link: Link) {
  confirmDialog({
    title: 'Delete this link?',
    message: `${link.short_url} and its QR code stop working for good, including printed copies. Archiving keeps them working while hiding the link.`,
    persistent: true,
    ok: { label: 'Delete', destructive: true },
  }).onOk(() => {
    mutations.remove.mutate(link.id, {
      onSuccess: () => notify({ message: 'Link deleted' }),
      onError: (err) => notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>
