<template>
  <Card class="gap-0 py-0 shadow-none" data-test="quick-create">
    <div class="px-4 pt-4 text-center">
      <h2 class="mb-4 text-2xl">What do you want to create?</h2>
      <ToggleGroup
        type="single"
        variant="outline"
        :model-value="kind"
        data-test="quick-kind"
        @update:model-value="setKind"
      >
        <ToggleGroupItem value="link" aria-label="Short link"
          ><LinkIcon /> Short link</ToggleGroupItem
        >
        <ToggleGroupItem value="qr" aria-label="QR code"><QrCode /> QR code</ToggleGroupItem>
      </ToggleGroup>
    </div>

    <form class="grid gap-2 p-4" @submit.prevent="submit">
      <div class="relative">
        <LinkIcon
          class="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4"
        />
        <Input
          v-model="destination"
          class="h-10 pl-9"
          placeholder="Enter your long URL"
          aria-label="Destination URL"
          maxlength="2048"
          :disabled="!canCreate"
          data-test="quick-destination"
        />
      </div>
      <div class="grid items-start gap-2 sm:grid-cols-[1fr_auto]">
        <div class="flex items-center gap-1">
          <span v-if="domainPrefix" class="text-muted-foreground text-sm">{{ domainPrefix }}</span>
          <Input
            v-model="backHalf"
            placeholder="back-half (optional)"
            aria-label="Custom back-half (optional)"
            maxlength="64"
            :disabled="!canCreate"
            data-test="quick-back-half"
          />
        </div>
        <LoadingButton
          type="submit"
          :loading="busy"
          :disabled="!canCreate || !destination.trim()"
          data-test="quick-submit"
        >
          {{ kind === 'link' ? 'Create link' : 'Create QR code' }}
        </LoadingButton>
      </div>
      <div v-if="!canCreate" class="text-muted-foreground text-xs">
        Viewers can't create links. Ask an admin for the Editor role.
      </div>
      <div v-else-if="leftText" class="text-muted-foreground text-xs" data-test="quick-left">
        {{ leftText }}
      </div>
      <Alert v-if="error" variant="destructive" data-test="quick-error">
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>
    </form>

    <template v-if="result">
      <Separator />
      <div class="flex items-center gap-4 p-4" data-test="quick-result">
        <QrImage v-if="result.qr" :qr="result.qr" :size="88" />
        <div class="min-w-0 flex-1">
          <div class="text-muted-foreground text-xs">
            Your {{ result.qr ? 'QR code' : 'short link' }}
          </div>
          <div class="text-primary truncate text-base" data-test="quick-short-url">
            {{ displayUrl(result.shortUrl) }}
          </div>
          <div class="text-muted-foreground truncate text-xs">{{ result.destination }}</div>
        </div>
        <Button v-if="result.qr" variant="outline" data-test="quick-download" @click="downloadPng">
          <Download /> PNG
        </Button>
        <Button
          data-test="quick-copy"
          @click="copyText(result.shortUrl, `Copied ${displayUrl(result.shortUrl)}`)"
        >
          <Copy /> Copy
        </Button>
      </div>
    </template>
  </Card>
</template>

<script setup lang="ts">
import { Copy, Download, Link as LinkIcon, QrCode } from '@lucide/vue';

import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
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

function setKind(value: unknown) {
  if (value !== 'link' && value !== 'qr') return; // a selected item cannot be deselected
  kind.value = value;
  reset();
}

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
