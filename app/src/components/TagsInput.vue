<script setup lang="ts">
import { X } from '@lucide/vue';
import { ref } from 'vue';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/** Chips plus a text field: Enter or a comma adds the tag; attributes (`data-test`) go on the field. */
defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<{ max?: number; placeholder?: string }>(), { max: 20 });
const model = defineModel<string[]>({ required: true });
const text = ref('');

function add() {
  const t = text.value.trim();
  text.value = '';
  if (!t || model.value.includes(t) || model.value.length >= props.max) return;
  model.value = [...model.value, t];
}
function remove(tag: string) {
  model.value = model.value.filter((x) => x !== tag);
}
function onBackspace() {
  if (!text.value && model.value.length) model.value = model.value.slice(0, -1);
}
</script>

<template>
  <div
    :class="
      cn(
        'border-input focus-within:border-ring focus-within:ring-ring/50 flex min-h-9 flex-wrap items-center gap-1 rounded-md border px-2 py-1 shadow-xs focus-within:ring-3',
        $attrs.class as string,
      )
    "
  >
    <Badge v-for="t in model" :key="t" variant="secondary" class="gap-1">
      {{ t }}
      <button type="button" :aria-label="`Remove tag ${t}`" @click="remove(t)">
        <X class="size-3" />
      </button>
    </Badge>
    <input
      v-model="text"
      class="placeholder:text-muted-foreground min-w-24 flex-1 bg-transparent text-sm outline-none"
      :placeholder="placeholder"
      v-bind="{ ...$attrs, class: undefined }"
      @keydown.enter.prevent="add"
      @keydown.,.prevent="add"
      @keydown.backspace="onBackspace"
      @blur="add"
    />
  </div>
</template>
