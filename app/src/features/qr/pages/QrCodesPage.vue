<template>
  <div class="p-4">
    <PageHeader title="QR Codes">
      <template #actions>
        <Button v-if="can('editor')" as-child data-test="create-qr">
          <router-link
            :to="{ name: 'qr-create', query: linkId != null ? { link_id: linkId } : {} }"
          >
            <Plus /> Create QR code
          </router-link>
        </Button>
      </template>
    </PageHeader>

    <EmptyLanding
      v-if="firstRun"
      :title="can('editor') ? 'QR codes for anything you print' : 'No QR codes yet'"
      :lead="landingLead"
      cards-title="What do you want to share?"
      :cards="can('editor') ? landingCards : []"
    >
      <template #action>
        <Button v-if="can('editor')" as-child size="lg" data-test="empty-create">
          <router-link :to="{ name: 'qr-create' }"
            >Create your first QR code <ArrowRight
          /></router-link>
        </Button>
      </template>
      <template #art><QrArt /></template>
    </EmptyLanding>

    <div v-if="!firstRun" class="mb-4 flex flex-wrap items-center gap-2">
      <div class="flex w-full items-center gap-1 sm:w-1/3">
        <Select :model-value="type ?? undefined" @update:model-value="setType">
          <SelectTrigger class="w-full" aria-label="Type"
            ><SelectValue placeholder="Type"
          /></SelectTrigger>
          <SelectContent>
            <SelectItem v-for="o in typeOptions" :key="o.value" :value="o.value">{{
              o.label
            }}</SelectItem>
          </SelectContent>
        </Select>
        <Button
          v-if="type"
          variant="ghost"
          size="icon-sm"
          aria-label="Clear type"
          @click="type = null"
        >
          <X />
        </Button>
      </div>
      <Badge v-if="linkId != null" variant="secondary" class="gap-1">
        <LinkIcon class="size-3" />Link #{{ linkId }}
        <button type="button" aria-label="Remove link filter" @click="clearLink">
          <X class="size-3" />
        </button>
      </Badge>
    </div>

    <Alert v-if="codes.isError.value" variant="destructive">
      <AlertDescription>{{ errorMessage(codes.error.value) }}</AlertDescription>
    </Alert>

    <Card v-else-if="!firstRun" class="gap-0 divide-y py-0 shadow-none">
      <template v-if="codes.isLoading.value">
        <div v-for="n in 3" :key="n" class="flex gap-4 p-4">
          <Skeleton class="size-22" />
          <div class="grid flex-1 content-start gap-2">
            <Skeleton class="h-4 w-2/5" /><Skeleton class="h-4 w-7/10" />
          </div>
        </div>
      </template>
      <QrItem
        v-for="qr in items"
        :key="qr.id"
        :qr="qr"
        :can-edit="can('editor')"
        @edit="openEdit"
        @delete="confirmDelete"
        @download="download"
        @campaign="openCampaign"
      />
      <div
        v-if="!codes.isLoading.value && !items.length"
        class="text-muted-foreground p-6 text-center"
        data-test="empty"
      >
        <template v-if="linkId != null">This link has no QR code yet.</template>
        <template v-else>No QR codes yet.</template>
        <div v-if="can('editor')" class="mt-4">
          <Button as-child variant="outline" class="text-primary">
            <router-link
              :to="{ name: 'qr-create', query: linkId != null ? { link_id: linkId } : {} }"
              >Create one</router-link
            >
          </Button>
        </div>
      </div>
    </Card>

    <div v-if="codes.hasNextPage.value" class="mt-4 flex justify-center">
      <LoadingButton
        variant="outline"
        class="text-primary"
        :loading="codes.isFetchingNextPage.value"
        @click="codes.fetchNextPage()"
      >
        Load more
      </LoadingButton>
    </div>
    <EndOfList v-else-if="items.length && !codes.isLoading.value" what="QR codes" />

    <QrEditDialog
      v-model="editOpen"
      :qr="editing"
      @saved="notify({ type: 'positive', message: 'QR code saved' })"
    />
    <AddToCampaignDialog
      v-model="campaignOpen"
      :link-ids="campaignQr?.link_id != null ? [campaignQr.link_id] : []"
      subject="The QR code joins with its short link, so its scans count for the campaign."
      @added="(c) => notify({ type: 'positive', message: `QR code added to ${c.name}` })"
    />
  </div>
</template>

<script setup lang="ts">
import { ArrowRight, Link as LinkIcon, Plus, X } from '@lucide/vue';

import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { confirmDialog, notify } from '@/lib/dialogs';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { Qr, QrType } from '@/api/types';
import AddToCampaignDialog from '@/features/campaigns/components/AddToCampaignDialog.vue';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';

import PageHeader from '@/shared/components/PageHeader.vue';
import EmptyLanding, { type EmptyCard } from '@/shared/components/EmptyLanding.vue';
import EndOfList from '@/shared/components/EndOfList.vue';
import QrArt from '@/shared/components/QrArt.vue';

import type { ImageFormat } from '../api';
import QrItem from '../components/QrItem.vue';
import QrEditDialog from '../components/QrEditDialog.vue';
import { QR_TYPES } from '../content';
import { QR_TYPE_ICONS } from '../components/icons';
import { downloadQr } from '../download';
import { useQrCodes, useQrMutations } from '../queries';

const campaignOpen = ref(false);
const campaignQr = ref<Qr | null>(null);
function openCampaign(qr: Qr) {
  campaignQr.value = qr;
  campaignOpen.value = true;
}
const route = useRoute();
const router = useRouter();
const store = useWorkspaceStore();
const { can } = useCurrentWorkspace();
const mutations = useQrMutations();

const typeOptions = QR_TYPES.map((t) => ({ label: t.label, value: t.value }));
const type = ref<QrType | null>(null);
function setType(v: unknown) {
  type.value = typeof v === 'string' && v ? (v as QrType) : null;
}
const linkId = computed(() => {
  const raw = Number(route.query.link_id);
  return Number.isInteger(raw) && raw > 0 ? raw : null;
});

const codes = useQrCodes(() => ({ type: type.value, linkId: linkId.value }));
const items = computed(() => codes.data.value?.pages.flat() ?? []);

/** Nothing yet, and no filter: show the landing instead of an empty list. */
const firstRun = computed(
  () =>
    !codes.isLoading.value &&
    !codes.isError.value &&
    !items.value.length &&
    !type.value &&
    linkId.value == null,
);
const landingLead = computed(() =>
  can('editor')
    ? 'Make a code for your website, Wi-Fi, contact card and more. A website code points at a short link, so you can change where it goes after it is printed and count every scan.'
    : 'Your workspace has no QR codes yet. Ask an editor to create the first one.',
);
const TYPE_BLURB: Record<QrType, string> = {
  url: 'Send people to a web address. You can change it later.',
  gs1_digital_link: 'Put a GS1 Digital Link on packaging, with the GTIN, batch and expiry date.',
  wifi: 'Let guests join your network without typing the password.',
  vcard: 'Share your name, phone and email in one scan.',
  phone: 'Start a phone call to your number.',
  sms: 'Open a text message, ready to send.',
  email: 'Open an email to your address.',
  text: 'Show a short message or any text.',
};
const landingCards: EmptyCard[] = QR_TYPES.map((t) => ({
  key: t.value,
  title: t.label,
  text: TYPE_BLURB[t.value],
  icon: QR_TYPE_ICONS[t.value],
  to: { name: 'qr-create', query: { type: t.value } },
  cta: 'Create one',
}));

const editOpen = ref(false);
const editing = ref<Qr | null>(null);

function clearLink() {
  void router.replace({ query: { ...route.query, link_id: undefined } });
}

function openEdit(qr: Qr) {
  editing.value = qr;
  editOpen.value = true;
}

async function download(qr: Qr, format: ImageFormat) {
  try {
    await downloadQr(store.currentId!, qr, format);
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}

function confirmDelete(qr: Qr) {
  confirmDialog({
    title: 'Delete this QR code?',
    message: qr.dynamic
      ? 'The image is deleted; its short link keeps working, so printed copies still scan.'
      : 'The QR code is removed from your workspace. Printed copies still scan, since their content is in the code itself.',
    persistent: true,
    ok: { label: 'Delete', destructive: true },
  }).onOk(() => {
    mutations.remove.mutate(qr.id, {
      onSuccess: () => notify({ message: 'QR code deleted' }),
      onError: (err) => notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>
