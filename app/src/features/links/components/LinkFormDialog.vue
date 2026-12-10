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
          <q-input
            v-model="form.destination"
            label="Destination URL"
            placeholder="https://example.com/very/long/page"
            outlined
            autofocus
            maxlength="2048"
            :rules="[(v: string) => !!v.trim() || 'Enter the long URL']"
            :error="!!fieldError('destination')"
            :error-message="fieldError('destination')"
            data-test="destination"
          />
          <q-input
            v-model="form.backHalf"
            label="Custom back-half (optional)"
            outlined
            maxlength="64"
            :disable="!!link"
            :hint="
              link ? 'The back-half of a link never changes.' : 'Leave empty for a random one.'
            "
            :error="!!fieldError('back_half')"
            :error-message="fieldError('back_half')"
            data-test="back-half"
          />
          <q-input
            v-model="form.title"
            label="Title (optional)"
            outlined
            maxlength="255"
            :error="!!fieldError('title')"
            :error-message="fieldError('title')"
            data-test="title"
          />
          <q-select
            v-model="form.tags"
            label="Tags"
            outlined
            multiple
            use-chips
            use-input
            hide-dropdown-icon
            new-value-mode="add-unique"
            input-debounce="0"
            :max-values="20"
            hint="Type a tag and press Enter"
            data-test="tags"
          />
          <q-input
            v-model="form.expiresAt"
            type="datetime-local"
            label="Expires (optional)"
            stack-label
            outlined
            clearable
            :error="!!fieldError('expires_at')"
            :error-message="fieldError('expires_at')"
          />

          <q-expansion-item
            icon="sell"
            label="UTM parameters"
            :caption="utmSummary"
            header-class="q-px-none"
            :default-opened="hasAnyUtm"
          >
            <div class="q-gutter-sm q-pt-sm">
              <q-select
                v-if="templates.length"
                v-model="form.utmTemplateId"
                :options="templates"
                option-value="id"
                option-label="name"
                emit-value
                map-options
                clearable
                outlined
                dense
                label="Fill from a template"
                hint="Template values fill the fields you leave empty"
              />
              <q-input
                v-for="f in UTM_FIELDS"
                :key="f"
                v-model="form.utm[f]"
                :label="`utm_${f}`"
                outlined
                dense
                maxlength="255"
                :data-test="`utm-${f}`"
              />
            </div>
          </q-expansion-item>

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

import { emptyForm, formFromLink, toCreateBody, toPatch, UTM_FIELDS, type LinkForm } from '../form';
import { useLinkMutations, useUtmTemplates } from '../queries';

const props = defineProps<{ modelValue: boolean; link?: Link | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [Link] }>();

const mutations = useLinkMutations();
const templatesQuery = useUtmTemplates();
const templates = computed(() => templatesQuery.data.value ?? []);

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

const hasAnyUtm = computed(() => UTM_FIELDS.some((f) => form.value.utm[f]));
const utmSummary = computed(() =>
  UTM_FIELDS.filter((f) => form.value.utm[f])
    .map((f) => `${f}=${form.value.utm[f]}`)
    .join(', '),
);

function fieldError(field: string): string | undefined {
  return apiError.value?.fieldMessage(field);
}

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
