<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <q-card style="width: 680px; max-width: 95vw">
      <q-card-section class="row items-center">
        <div class="text-h6">Create a new QR code</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>

      <q-form @submit="submit">
        <q-card-section class="q-gutter-md">
          <div>
            <div class="text-caption text-grey-8 q-mb-xs">Type</div>
            <q-btn-toggle
              v-model="form.type"
              :options="typeOptions"
              no-caps
              unelevated
              toggle-color="primary"
              class="flex-wrap"
              data-test="qr-type"
              @update:model-value="onTypeChange"
            />
          </div>

          <q-input
            v-model="form.title"
            label="Title (optional)"
            outlined
            dense
            maxlength="255"
            data-test="qr-title"
          />

          <template v-if="form.type === 'url'">
            <div class="text-body2 text-grey-8">
              Website codes are dynamic: they hold a short link, so you can change where they lead
              after printing.
            </div>
            <q-option-group
              v-model="form.linkMode"
              inline
              :options="[
                { label: 'New short link', value: 'new' },
                { label: 'An existing link', value: 'existing' },
              ]"
            />
            <template v-if="form.linkMode === 'new'">
              <q-input
                v-model="form.destination"
                label="Destination URL"
                outlined
                dense
                maxlength="2048"
                :rules="[(v: string) => !!v.trim() || 'Enter the website address']"
                data-test="qr-destination"
              />
              <q-input
                v-model="form.backHalf"
                label="Custom back-half (optional)"
                outlined
                dense
                maxlength="64"
              />
            </template>
            <LinkPicker v-else v-model="form.linkId" />
          </template>

          <QrContentFields v-else v-model="form.content" :type="form.type" />

          <q-separator />
          <div class="text-subtitle2">Design</div>
          <QrDesignFields v-model="form.design" />

          <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="form-error">{{
            error
          }}</q-banner>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn v-close-popup flat label="Cancel" no-caps />
          <q-btn
            type="submit"
            color="primary"
            unelevated
            no-caps
            label="Create QR code"
            :loading="create.isPending.value"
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
import type { Qr, QrType } from '@/api/types';
import LinkPicker from '@/features/links/components/LinkPicker.vue';
import { normalizeDestination } from '@/features/links/form';

import { defaultContent, emptyQrForm, QR_TYPES, toQrIn, type NewQrForm } from '../content';
import { useQrMutations } from '../queries';
import QrContentFields from './QrContentFields.vue';
import QrDesignFields from './QrDesignFields.vue';

const props = defineProps<{ modelValue: boolean; linkId?: number | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; created: [Qr] }>();

const { create } = useQrMutations();
const form = ref<NewQrForm>(emptyQrForm());
const error = ref('');
const typeOptions = computed(() =>
  QR_TYPES.map((t) => ({ label: t.label, value: t.value, icon: t.icon })),
);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    form.value = emptyQrForm();
    if (props.linkId != null) {
      form.value.linkMode = 'existing';
      form.value.linkId = props.linkId;
    }
    error.value = '';
  },
  { immediate: true },
);

function onTypeChange(type: QrType) {
  form.value.content = defaultContent(type);
}

async function submit() {
  error.value = '';
  try {
    const qr = await create.mutateAsync(toQrIn(form.value, normalizeDestination));
    emit('created', qr);
    emit('update:modelValue', false);
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
