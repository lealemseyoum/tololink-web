<template>
  <div class="q-gutter-md">
    <q-input
      v-model="model.destination"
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
      v-model="model.backHalf"
      label="Custom back-half (optional)"
      outlined
      maxlength="64"
      :disable="editing"
      :hint="editing ? 'The back-half of a link never changes.' : 'Leave empty for a random one.'"
      :error="!!fieldError('back_half')"
      :error-message="fieldError('back_half')"
      data-test="back-half"
    />
    <q-input
      v-model="model.title"
      label="Title (optional)"
      outlined
      maxlength="255"
      :error="!!fieldError('title')"
      :error-message="fieldError('title')"
      data-test="title"
    />
    <q-select
      v-model="model.tags"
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
      v-model="model.expiresAt"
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
          v-model="model.utmTemplateId"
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
          v-model="model.utm[f]"
          :label="`utm_${f}`"
          outlined
          dense
          maxlength="255"
          :data-test="`utm-${f}`"
        />
      </div>
    </q-expansion-item>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import type { ApiError } from '@/api/errors';

import { UTM_FIELDS, type LinkForm } from '../form';
import { useUtmTemplates } from '../queries';

const model = defineModel<LinkForm>({ required: true });
const props = defineProps<{ editing?: boolean; apiError?: ApiError | null }>();

const templatesQuery = useUtmTemplates();
const templates = computed(() => templatesQuery.data.value ?? []);

const hasAnyUtm = computed(() => UTM_FIELDS.some((f) => model.value.utm[f]));
const utmSummary = computed(() =>
  UTM_FIELDS.filter((f) => model.value.utm[f])
    .map((f) => `${f}=${model.value.utm[f]}`)
    .join(', '),
);

function fieldError(field: string): string | undefined {
  return props.apiError?.fieldMessage(field);
}
</script>
