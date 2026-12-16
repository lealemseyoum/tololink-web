<script setup lang="ts" generic="V extends string | number">
import { Check, ChevronsUpDown, Loader2, Search } from '@lucide/vue';
import { refDebounced } from '@vueuse/core';
import { ListboxContent, ListboxFilter, ListboxItem, ListboxRoot } from 'reka-ui';
import { computed, ref, watch } from 'vue';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface SearchableSelectOption<T> {
  value: T;
  label: string;
  /** Extra text the local filter also matches. */
  searchText?: string;
}

defineOptions({ inheritAttrs: false });

/**
 * A searchable select. Filters `options` locally by default; with `remote` it only emits
 * `search` (debounced) and shows `options` as given, for lists fetched from the API.
 * `data-test` lands on the trigger button.
 */
const props = withDefaults(
  defineProps<{
    options: SearchableSelectOption<V>[];
    multiple?: boolean;
    remote?: boolean;
    loading?: boolean;
    disabled?: boolean;
    invalid?: boolean;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    /** Label to show for a chosen value that is not in `options` yet. */
    selectedLabel?: string;
    class?: string;
  }>(),
  { placeholder: 'Select…', searchPlaceholder: 'Search…', emptyText: 'No results' },
);
const model = defineModel<V | V[] | null>({ default: null });
const emit = defineEmits<{ search: [string] }>();

const open = ref(false);
const text = ref('');
const debounced = refDebounced(text, 250);
watch(debounced, (t) => props.remote && emit('search', t));
watch(open, (o) => {
  if (o) {
    text.value = '';
    if (props.remote) emit('search', '');
  }
});

const shown = computed(() => {
  if (props.remote) return props.options;
  const n = text.value.trim().toLowerCase();
  if (!n) return props.options;
  return props.options.filter((o) => `${o.label} ${o.searchText ?? ''}`.toLowerCase().includes(n));
});

const triggerLabel = computed(() => {
  const m = model.value;
  if (Array.isArray(m)) {
    if (!m.length) return '';
    return props.options
      .filter((o) => m.includes(o.value))
      .map((o) => o.label)
      .join(', ');
  }
  if (m == null) return '';
  return props.options.find((o) => o.value === m)?.label ?? props.selectedLabel ?? '';
});

function isSelected(v: V): boolean {
  const m = model.value;
  return Array.isArray(m) ? m.includes(v) : m === v;
}
function onUpdate(v: unknown) {
  model.value = v as V | V[];
  if (!props.multiple) open.value = false;
}
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child>
      <Button
        v-bind="$attrs"
        type="button"
        variant="outline"
        role="combobox"
        :aria-expanded="open"
        :aria-invalid="invalid || undefined"
        :disabled="disabled"
        :class="
          cn(
            'w-full justify-between px-3 font-normal aria-invalid:border-destructive',
            !triggerLabel && 'text-muted-foreground',
            props.class,
          )
        "
      >
        <span class="truncate">{{ triggerLabel || placeholder }}</span>
        <ChevronsUpDown class="opacity-50" />
      </Button>
    </PopoverTrigger>
    <PopoverContent class="w-(--reka-popover-trigger-width) min-w-64 p-0" align="start">
      <ListboxRoot
        :model-value="model as never"
        :multiple="multiple"
        highlight-on-hover
        @update:model-value="onUpdate"
      >
        <div class="flex h-9 items-center gap-2 border-b px-3">
          <Search class="size-4 shrink-0 opacity-50" />
          <ListboxFilter
            v-model="text"
            auto-focus
            :placeholder="searchPlaceholder"
            class="placeholder:text-muted-foreground flex h-9 w-full bg-transparent text-sm outline-hidden"
          />
          <Loader2 v-if="loading" class="size-4 shrink-0 animate-spin opacity-50" />
        </div>
        <ListboxContent class="max-h-72 overflow-y-auto p-1">
          <ListboxItem
            v-for="o in shown"
            :key="String(o.value)"
            :value="o.value"
            class="data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none"
          >
            <slot name="option" :option="o">{{ o.label }}</slot>
            <Check v-if="isSelected(o.value)" class="ml-auto size-4 shrink-0" />
          </ListboxItem>
          <div
            v-if="!shown.length && !loading"
            class="text-muted-foreground py-6 text-center text-sm"
          >
            {{ emptyText }}
          </div>
        </ListboxContent>
      </ListboxRoot>
    </PopoverContent>
  </Popover>
</template>
