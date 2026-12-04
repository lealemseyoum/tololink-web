<template>
  <q-select
    :model-value="modelValue"
    :options="options"
    use-input
    fill-input
    hide-selected
    input-debounce="0"
    outlined
    :label="label"
    :clearable="clearable"
    @filter="onFilter"
    @update:model-value="(v: string | null) => emit('update:modelValue', v)"
  />
</template>

<script setup lang="ts">
import { ref } from 'vue';

import { filterTimeZones, timeZoneOptions } from '@/shared/timeZones';

defineProps<{ modelValue: string | null; label: string; clearable?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>();

const all = timeZoneOptions();
const options = ref(all);

function onFilter(needle: string, update: (fn: () => void) => void) {
  update(() => {
    options.value = filterTimeZones(all, needle);
  });
}
</script>
