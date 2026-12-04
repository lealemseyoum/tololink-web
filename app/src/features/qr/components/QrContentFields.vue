<template>
  <div class="q-gutter-sm">
    <template v-for="f in fields" :key="f.key">
      <q-toggle v-if="f.kind === 'toggle'" v-model="model[f.key]" :label="f.label" />
      <q-select
        v-else-if="f.kind === 'select'"
        v-model="model[f.key]"
        :options="f.options"
        emit-value
        map-options
        outlined
        dense
        :label="f.label"
      />
      <q-input
        v-else
        v-model="model[f.key] as string"
        :label="f.required ? f.label : `${f.label} (optional)`"
        :type="f.kind === 'textarea' ? 'textarea' : (f.kind ?? 'text')"
        :autogrow="f.kind === 'textarea'"
        outlined
        dense
        :rules="
          f.required ? [(v: string) => !!v?.trim() || `Enter the ${f.label.toLowerCase()}`] : []
        "
        :data-test="`content-${f.key}`"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import type { QrType } from '@/api/types';

import { CONTENT_FIELDS } from '../content';

const props = defineProps<{ type: Exclude<QrType, 'url'> }>();
const model = defineModel<Record<string, string | boolean>>({ required: true });
const fields = computed(() => CONTENT_FIELDS[props.type]);
</script>
