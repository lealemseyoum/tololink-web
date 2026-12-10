<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h5">QR Codes</div>
      <q-space />
      <q-btn
        v-if="can('editor')"
        color="primary"
        unelevated
        no-caps
        icon="add"
        label="Create QR code"
        data-test="create-qr"
        @click="createOpen = true"
      />
    </div>

    <div class="row q-col-gutter-sm items-center q-mb-md">
      <div class="col-12 col-sm-4">
        <q-select
          v-model="type"
          :options="typeOptions"
          emit-value
          map-options
          clearable
          outlined
          dense
          label="Type"
        />
      </div>
      <div v-if="linkId != null" class="col-auto">
        <q-chip removable icon="link" @remove="clearLink">Link #{{ linkId }}</q-chip>
      </div>
    </div>

    <q-banner v-if="codes.isError.value" class="bg-red-1 text-negative" rounded>{{
      errorMessage(codes.error.value)
    }}</q-banner>

    <div v-else class="row q-col-gutter-md">
      <template v-if="codes.isLoading.value">
        <div v-for="n in 4" :key="n" class="col-12 col-sm-6 col-md-4 col-lg-3">
          <q-skeleton height="300px" />
        </div>
      </template>
      <div v-for="qr in items" :key="qr.id" class="col-12 col-sm-6 col-md-4 col-lg-3">
        <QrCard
          :qr="qr"
          :can-edit="can('editor')"
          @edit="openEdit"
          @delete="confirmDelete"
          @download="download"
        />
      </div>
      <div
        v-if="!codes.isLoading.value && !items.length"
        class="col-12 text-center text-grey-7 q-pa-xl"
        data-test="empty"
      >
        <template v-if="linkId != null">This link has no QR code yet.</template>
        <template v-else>No QR codes yet.</template>
        <div v-if="can('editor')" class="q-mt-md">
          <q-btn outline color="primary" no-caps label="Create one" @click="createOpen = true" />
        </div>
      </div>
    </div>

    <div v-if="codes.hasNextPage.value" class="row justify-center q-mt-md">
      <q-btn
        outline
        no-caps
        color="primary"
        label="Load more"
        :loading="codes.isFetchingNextPage.value"
        @click="codes.fetchNextPage()"
      />
    </div>

    <QrCreateDialog v-model="createOpen" :link-id="linkId" @created="onCreated" />
    <QrEditDialog
      v-model="editOpen"
      :qr="editing"
      @saved="$q.notify({ type: 'positive', message: 'QR code saved' })"
    />
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { Qr, QrType } from '@/api/types';
import { useCreateQuery } from '@/features/create/useCreateQuery';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';

import type { ImageFormat } from '../api';
import QrCard from '../components/QrCard.vue';
import QrCreateDialog from '../components/QrCreateDialog.vue';
import QrEditDialog from '../components/QrEditDialog.vue';
import { QR_TYPES } from '../content';
import { downloadQr } from '../download';
import { useQrCodes, useQrMutations } from '../queries';

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const store = useWorkspaceStore();
const { can } = useCurrentWorkspace();
const mutations = useQrMutations();

const typeOptions = QR_TYPES.map((t) => ({ label: t.label, value: t.value }));
const type = ref<QrType | null>(null);
const linkId = computed(() => {
  const raw = Number(route.query.link_id);
  return Number.isInteger(raw) && raw > 0 ? raw : null;
});

const codes = useQrCodes(() => ({ type: type.value, linkId: linkId.value }));
const items = computed(() => codes.data.value?.pages.flat() ?? []);

const createOpen = ref(false);
useCreateQuery(
  () => (createOpen.value = true),
  () => can('editor'),
);
const editOpen = ref(false);
const editing = ref<Qr | null>(null);

function clearLink() {
  void router.replace({ query: { ...route.query, link_id: undefined } });
}

function onCreated() {
  $q.notify({ type: 'positive', message: 'QR code created' });
}

function openEdit(qr: Qr) {
  editing.value = qr;
  editOpen.value = true;
}

async function download(qr: Qr, format: ImageFormat) {
  try {
    await downloadQr(store.currentId!, qr, format);
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}

function confirmDelete(qr: Qr) {
  $q.dialog({
    title: 'Delete this QR code?',
    message: qr.dynamic
      ? 'The image is deleted; its short link keeps working, so printed copies still scan.'
      : 'The QR code is removed from your workspace. Printed copies still scan, since their content is in the code itself.',
    cancel: true,
    persistent: true,
    ok: { label: 'Delete', color: 'negative', unelevated: true, noCaps: true },
  }).onOk(() => {
    mutations.remove.mutate(qr.id, {
      onSuccess: () => $q.notify({ message: 'QR code deleted' }),
      onError: (err) => $q.notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>
