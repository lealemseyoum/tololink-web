<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <q-card v-if="qr" style="width: 680px; max-width: 95vw">
      <q-card-section class="row items-center">
        <div class="text-h6">Edit QR code</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>

      <q-form @submit="submit">
        <q-card-section class="row q-col-gutter-md">
          <div class="col-12 col-sm-auto flex flex-center">
            <QrImage :qr="qr" :size="168" />
          </div>
          <div class="col q-gutter-md">
            <q-input v-model="title" label="Title" outlined dense maxlength="255" />
            <div v-if="qr.dynamic" class="text-body2 text-grey-8">
              This code holds a short link. To change where it leads, edit the link.
              <q-btn
                flat
                dense
                no-caps
                color="primary"
                label="Go to links"
                :to="{ name: 'links' }"
              />
            </div>
            <QrContentFields v-else v-model="content" :type="qr.type as Exclude<QrType, 'url'>" />
          </div>

          <div class="col-12">
            <div class="text-subtitle2 q-mb-sm">Design</div>
            <QrDesignFields v-model="design" :has-logo="qr.has_logo" />
          </div>

          <div class="col-12">
            <div class="text-subtitle2 q-mb-xs">Logo</div>
            <div v-if="!logoAllowed" class="text-body2 text-grey-8">
              Your plan does not include logos.
            </div>
            <div v-else class="row items-center q-gutter-sm">
              <q-file
                v-model="logoFile"
                :accept="LOGO_TYPES.join(',')"
                outlined
                dense
                clearable
                style="min-width: 240px"
                :label="qr.has_logo ? 'Replace logo (PNG or SVG)' : 'Add a logo (PNG or SVG)'"
                :max-file-size="maxLogoBytes"
                @rejected="logoRejected"
              >
                <template #prepend><q-icon name="image" /></template>
              </q-file>
              <q-btn
                v-if="qr.has_logo"
                flat
                no-caps
                color="negative"
                label="Remove logo"
                :loading="mutations.removeLogo.isPending.value"
                @click="dropLogo"
              />
            </div>
          </div>

          <div v-if="error" class="col-12">
            <q-banner class="bg-red-1 text-negative" rounded>{{ error }}</q-banner>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn v-close-popup flat label="Cancel" no-caps />
          <q-btn
            type="submit"
            color="primary"
            unelevated
            no-caps
            label="Save"
            :loading="saving"
            data-test="save"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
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
