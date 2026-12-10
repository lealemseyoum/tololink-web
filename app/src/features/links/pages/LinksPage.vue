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
        @click="openCreate"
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
        <q-toggle v-model="archived" label="Archived links" data-test="show-archived" />
      </div>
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
          @edit="openEdit"
          @archive="toggleArchive"
          @delete="confirmDelete"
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

    <LinkFormDialog v-model="dialogOpen" :link="editing" @saved="onSaved" />
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref } from 'vue';

import { errorMessage } from '@/api/errors';
import type { Link } from '@/api/types';
import { useCreateQuery } from '@/features/create/useCreateQuery';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { copyText } from '@/shared/clipboard';

import LinkFormDialog from '../components/LinkFormDialog.vue';
import LinkItem from '../components/LinkItem.vue';
import { useLinkMutations, useLinks } from '../queries';

const $q = useQuasar();
const { can } = useCurrentWorkspace();
const mutations = useLinkMutations();

const search = ref<string | null>('');
const tag = ref<string | null>('');
const archived = ref(false);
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

const dialogOpen = ref(false);
const editing = ref<Link | null>(null);

function openCreate() {
  editing.value = null;
  dialogOpen.value = true;
}

useCreateQuery(openCreate, () => can('editor'));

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
