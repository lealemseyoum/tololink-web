<script setup lang="ts">
import { X } from '@lucide/vue';
import { watchDebounced } from '@vueuse/core';
import { ref, watch, type Component } from 'vue';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

/**
 * A text field with a leading icon, a clear button and a debounced `v-model` (the model only
 * changes `debounce` ms after typing stops). Attributes (`data-test`, `placeholder`) go on the input.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
  defineProps<{ icon?: Component; debounce?: number; clearable?: boolean }>(),
  {
    debounce: 300,
    clearable: true,
  },
);
const model = defineModel<string | null>({ default: '' });
const text = ref(model.value ?? '');
watch(model, (v) => {
  if (v !== text.value) text.value = v ?? '';
});
watchDebounced(text, (v) => (model.value = v), { debounce: props.debounce });
function clear() {
  text.value = '';
  model.value = '';
}
</script>

<template>
  <div :class="cn('relative', $attrs.class as string)">
    <component
      :is="icon"
      v-if="icon"
      class="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4"
    />
    <Input
      v-model="text"
      :class="[icon ? 'pl-9' : '', clearable ? 'pr-8' : '']"
      v-bind="{ ...$attrs, class: undefined }"
    />
    <button
      v-if="clearable && text"
      type="button"
      class="text-muted-foreground absolute top-2.5 right-2.5"
      aria-label="Clear"
      @click="clear"
    >
      <X class="size-4" />
    </button>
  </div>
</template>
