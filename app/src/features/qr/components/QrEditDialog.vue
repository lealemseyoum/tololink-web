<template>
  <Dialog :open="modelValue" @update:open="emit('update:modelValue', $event)">
    <DialogContent
      v-if="qr"
      class="max-h-[92vh] overflow-y-auto sm:max-w-170"
      @interact-outside.prevent
      @escape-key-down.prevent
    >
      <DialogHeader>
        <DialogTitle>Edit QR code</DialogTitle>
        <DialogDescription class="sr-only"
          >Change the QR code's details and design.</DialogDescription
        >
      </DialogHeader>
      <form class="grid gap-4" novalidate @submit.prevent="submit">
        <div class="flex flex-col gap-4 sm:flex-row">
          <div class="flex justify-center"><QrImage :qr="qr" :size="168" /></div>
          <div class="grid flex-1 gap-3">
            <FormField #default="{ id }" label="Title">
              <Input :id="id" v-model="title" maxlength="255" />
            </FormField>
            <div v-if="qr.dynamic" class="text-muted-foreground text-sm">
              This code holds a short link. To change where it leads, edit the link.
              <Button as-child variant="ghost" size="sm" class="text-primary">
                <router-link :to="{ name: 'links' }">Go to links</router-link>
              </Button>
            </div>
            <QrContentFields
              v-else
              ref="contentFields"
              v-model="content"
              :type="qr.type as Exclude<QrType, 'url'>"
            />
          </div>
        </div>
        <div>
          <div class="mb-2 text-sm font-medium">Design</div>
          <QrDesignFields v-model="design" :has-logo="qr.has_logo" />
        </div>
        <div>
          <div class="mb-1 text-sm font-medium">Logo</div>
          <div v-if="!logoAllowed" class="text-muted-foreground text-sm">
            Your plan does not include logos.
          </div>
          <div v-else class="flex flex-wrap items-center gap-2">
            <FormField
              #default="{ id }"
              :label="qr.has_logo ? 'Replace logo (PNG or SVG)' : 'Add a logo (PNG or SVG)'"
              class="min-w-60"
            >
              <Input
                :id="id"
                ref="logoInput"
                type="file"
                :accept="LOGO_TYPES.join(',')"
                @change="onLogo"
              />
            </FormField>
            <LoadingButton
              v-if="qr.has_logo"
              type="button"
              variant="ghost"
              class="text-destructive"
              :loading="mutations.removeLogo.isPending.value"
              @click="dropLogo"
            >
              Remove logo
            </LoadingButton>
          </div>
        </div>
        <Alert v-if="error" variant="destructive">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="emit('update:modelValue', false)"
            >Cancel</Button
          >
          <LoadingButton type="submit" :loading="saving" data-test="save">Save</LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { computed, ref, watch } from 'vue';

import { errorMessage } from '@/api/errors';
import type { Qr, QrPatch, QrType } from '@/api/types';
import { useEntitlements } from '@/features/billing/queries';

import { LOGO_TYPES } from '../api';
import { cleanContent, defaultContent, type QrDesign } from '../content';
import { useQrMutations } from '../queries';
import QrContentFields from './QrContentFields.vue';
import QrDesignFields from './QrDesignFields.vue';
import QrImage from './QrImage.vue';

const props = defineProps<{ modelValue: boolean; qr: Qr | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [Qr] }>();

const mutations = useQrMutations();
const entitlements = useEntitlements();
const logoAllowed = computed(() => entitlements.data.value?.capabilities['qr.logo'] === true);
// Matches the backend default (TOLOLINK_QR_LOGO_MAX_BYTES); the server has the final say.
const maxLogoBytes = 256 * 1024;

const title = ref('');
const content = ref<Record<string, string | boolean>>({});
const design = ref<QrDesign>({ dark: '#000000', light: '#ffffff', errorCorrection: 'M' });
const logoFile = ref<File | null>(null);
const contentFields = ref<InstanceType<typeof QrContentFields> | null>(null);
const logoInput = ref<{ $el: HTMLInputElement } | null>(null);
const error = ref('');
const saving = ref(false);

watch(
  () => [props.modelValue, props.qr] as const,
  ([open, qr]) => {
    if (!open || !qr) return;
    title.value = qr.title ?? '';
    content.value = {
      ...defaultContent(qr.type),
      ...(qr.content as Record<string, string | boolean>),
    };
    design.value = { dark: qr.dark, light: qr.light, errorCorrection: qr.error_correction };
    logoFile.value = null;
    error.value = '';
  },
  { immediate: true },
);

function onLogo(event: Event) {
  const input = event.target as HTMLInputElement;
  const f = input.files?.[0] ?? null;
  if (f && f.size > maxLogoBytes) {
    input.value = '';
    logoFile.value = null;
    logoRejected();
    return;
  }
  error.value = '';
  logoFile.value = f;
}

function logoRejected() {
  error.value = 'The logo must be a PNG or SVG file of at most 256 KB.';
}

async function dropLogo() {
  if (!props.qr) return;
  try {
    emit('saved', await mutations.removeLogo.mutateAsync(props.qr.id));
  } catch (err) {
    error.value = errorMessage(err);
  }
}

function patchFor(qr: Qr): QrPatch {
  const patch: QrPatch = {};
  const t = title.value.trim();
  if (t !== (qr.title ?? '')) patch.title = t || null;
  if (!qr.dynamic) {
    const next = cleanContent(content.value);
    if (JSON.stringify(next) !== JSON.stringify(cleanContent(qr.content))) patch.content = next;
  }
  if (design.value.dark !== qr.dark) patch.dark = design.value.dark;
  if (design.value.light !== qr.light) patch.light = design.value.light;
  if (design.value.errorCorrection !== qr.error_correction)
    patch.error_correction = design.value.errorCorrection;
  return patch;
}

async function submit() {
  const qr = props.qr;
  if (!qr) return;
  error.value = '';
  if (contentFields.value && !contentFields.value.validate()) return;
  saving.value = true;
  try {
    let saved = qr;
    const patch = patchFor(qr);
    if (Object.keys(patch).length) saved = await mutations.update.mutateAsync({ id: qr.id, patch });
    if (logoFile.value)
      saved = await mutations.setLogo.mutateAsync({ id: qr.id, file: logoFile.value });
    emit('saved', saved);
    emit('update:modelValue', false);
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    saving.value = false;
  }
}
</script>
