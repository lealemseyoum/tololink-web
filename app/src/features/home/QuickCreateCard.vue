<template>
  <q-card flat bordered data-test="quick-create">
    <q-card-section class="text-center q-pb-none">
      <div class="text-h5 q-mb-md">What do you want to create?</div>
      <q-btn-toggle
        v-model="kind"
        no-caps
        unelevated
        rounded
        toggle-color="primary"
        :options="[
          { label: 'Short link', value: 'link', icon: 'link' },
          { label: 'QR code', value: 'qr', icon: 'qr_code_2' },
        ]"
        data-test="quick-kind"
        @update:model-value="reset"
      />
    </q-card-section>

    <q-form class="q-pa-md" @submit="submit">
      <q-input
        v-model="destination"
        outlined
        placeholder="Enter your long URL"
        aria-label="Destination URL"
        maxlength="2048"
        :disable="!canCreate"
        data-test="quick-destination"
      >
        <template #prepend><q-icon name="link" /></template>
      </q-input>
      <div class="row q-col-gutter-sm q-mt-xs items-start">
        <div class="col-12 col-sm">
          <q-input
            v-model="backHalf"
            outlined
            dense
            placeholder="back-half (optional)"
            aria-label="Custom back-half (optional)"
            maxlength="64"
            :prefix="domainPrefix"
            :disable="!canCreate"
            data-test="quick-back-half"
          />
        </div>
        <div class="col-12 col-sm-auto">
          <q-btn
            type="submit"
            color="primary"
            unelevated
            no-caps
            class="full-width"
            :label="kind === 'link' ? 'Create link' : 'Create QR code'"
            :loading="busy"
            :disable="!canCreate || !destination.trim()"
            data-test="quick-submit"
          />
        </div>
      </div>
      <div v-if="!canCreate" class="text-caption text-grey-7 q-mt-sm">
        Viewers can't create links. Ask an admin for the Editor role.
      </div>
      <div v-else-if="leftText" class="text-caption text-grey-7 q-mt-sm" data-test="quick-left">
        {{ leftText }}
      </div>
      <q-banner v-if="error" class="bg-red-1 text-negative q-mt-sm" rounded data-test="quick-error">
        {{ error }}
      </q-banner>
    </q-form>

    <template v-if="result">
      <q-separator />
      <q-card-section class="row items-center q-gutter-md no-wrap" data-test="quick-result">
        <QrImage v-if="result.qr" :qr="result.qr" :size="88" />
        <div class="col">
          <div class="text-caption text-grey-7">
            Your {{ result.qr ? 'QR code' : 'short link' }}
          </div>
          <div class="text-subtitle1 text-primary ellipsis" data-test="quick-short-url">
            {{ displayUrl(result.shortUrl) }}
          </div>
          <div class="text-caption text-grey-7 ellipsis">{{ result.destination }}</div>
        </div>
        <q-btn
          v-if="result.qr"
          outline
          color="primary"
          no-caps
          icon="download"
          label="PNG"
          data-test="quick-download"
          @click="downloadPng"
        />
        <q-btn
          unelevated
          color="primary"
          no-caps
          icon="content_copy"
          label="Copy"
          data-test="quick-copy"
          @click="copyText(result.shortUrl, `Copied ${displayUrl(result.shortUrl)}`)"
        />
      </q-card-section>
    </template>
  </q-card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';

import { errorMessage } from '@/api/errors';
import type { Qr } from '@/api/types';
import { useUsage } from '@/features/billing/queries';
import { normalizeDestination } from '@/features/links/form';
import { useLinkMutations } from '@/features/links/queries';
import QrImage from '@/features/qr/components/QrImage.vue';
import { emptyQrForm, toQrIn } from '@/features/qr/content';
import { downloadQr } from '@/features/qr/download';
import { useQrMutations } from '@/features/qr/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { copyText } from '@/shared/clipboard';
import { displayUrl } from '@/shared/format';

import { remaining } from './home';

const props = defineProps<{
  domain?: string | null;
  /** Filled in from the homepage's hero form (`/?url=...&type=qr`). */
  initial?: { url: string; kind: 'link' | 'qr' } | null;
}>();

const { can } = useCurrentWorkspace();
const store = useWorkspaceStore();
const links = useLinkMutations();
const qrs = useQrMutations();

const kind = ref<'link' | 'qr'>(props.initial?.kind ?? 'link');
const destination = ref(props.initial?.url ?? '');
const backHalf = ref('');
const error = ref('');
const result = ref<{ shortUrl: string; destination: string; qr: Qr | null } | null>(null);

const canCreate = computed(() => can('editor'));
const usage = useUsage();
const leftText = computed(() => {
  const key = kind.value === 'link' ? 'links.per_month' : 'qr.dynamic.max';
  const n = remaining(usage.data.value, key);
  if (n == null) return '';
  if (kind.value === 'link') return `${n} ${n === 1 ? 'link' : 'links'} left this month`;
  return `${n} dynamic QR ${n === 1 ? 'code' : 'codes'} left`;
});
const busy = computed(() => links.create.isPending.value || qrs.create.isPending.value);
const domainPrefix = computed(() => (props.domain ? `${props.domain}/` : undefined));

function reset() {
  error.value = '';
  result.value = null;
}

async function submit() {
  reset();
  const dest = normalizeDestination(destination.value);
  const back = backHalf.value.trim();
  try {
    if (kind.value === 'link') {
      const link = await links.create.mutateAsync({
        destination: dest,
        ...(back ? { back_half: back } : {}),
      });
      result.value = { shortUrl: link.short_url, destination: link.destination, qr: null };
      void copyText(link.short_url, `Created and copied ${displayUrl(link.short_url)}`);
    } else {
      const form = { ...emptyQrForm(), destination: dest, backHalf: back };
      const qr = await qrs.create.mutateAsync(toQrIn(form, normalizeDestination));
      result.value = { shortUrl: qr.encoded_text, destination: dest, qr };
    }
    destination.value = '';
    backHalf.value = '';
  } catch (err) {
    error.value = errorMessage(err);
  }
}

async function downloadPng() {
  if (!result.value?.qr || !store.currentId) return;
  try {
    await downloadQr(store.currentId, result.value.qr, 'png');
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
