<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <q-card style="width: 640px; max-width: 95vw">
      <q-card-section class="row items-center">
        <div class="text-h6">{{ link ? 'Edit link' : 'Create a new link' }}</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>

      <q-form ref="formRef" @submit="submit">
        <q-card-section class="q-gutter-md">
          <LinkFormFields v-model="form" :editing="!!link" :api-error="apiError" />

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
            :label="link ? 'Save' : 'Create link'"
            :loading="busy"
            data-test="save"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import type { Link } from '@/api/types';

import { emptyForm, formFromLink, toCreateBody, toPatch, type LinkForm } from '../form';
import { useLinkMutations } from '../queries';
import LinkFormFields from './LinkFormFields.vue';

const props = defineProps<{ modelValue: boolean; link?: Link | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [Link] }>();

const mutations = useLinkMutations();

const form = ref<LinkForm>(emptyForm());
const apiError = ref<ApiError | null>(null);
const error = ref('');
const busy = computed(() => mutations.create.isPending.value || mutations.update.isPending.value);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    form.value = props.link ? formFromLink(props.link) : emptyForm();
    apiError.value = null;
    error.value = '';
  },
  { immediate: true },
);

async function submit() {
  apiError.value = null;
  error.value = '';
  try {
    const saved = props.link
      ? await mutations.update.mutateAsync({
          id: props.link.id,
          patch: toPatch(form.value, props.link),
        })
      : await mutations.create.mutateAsync(toCreateBody(form.value));
    emit('saved', saved);
    emit('update:modelValue', false);
  } catch (err) {
    if (err instanceof ApiError) {
      apiError.value = err;
      const named = err.fieldErrors.some((e) => e.field);
      error.value = named ? '' : err.message;
    } else {
      error.value = errorMessage(err);
    }
  }
}
</script>
