<template>
  <q-select
    :model-value="modelValue"
    :options="options"
    option-value="id"
    :option-label="label"
    emit-value
    map-options
    use-input
    input-debounce="250"
    outlined
    :label="pickerLabel"
    :loading="loading"
    :rules="[(v: number | null) => v != null || 'Choose a link']"
    data-test="link-picker"
    @filter="filter"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #option="scope">
      <q-item v-bind="scope.itemProps">
        <q-item-section>
          <q-item-label>{{ scope.opt.title || displayUrl(scope.opt.destination) }}</q-item-label>
          <q-item-label caption>{{ displayUrl(scope.opt.short_url) }}</q-item-label>
        </q-item-section>
      </q-item>
    </template>
    <template #no-option>
      <q-item><q-item-section class="text-grey">No links found</q-item-section></q-item>
    </template>
  </q-select>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

import type { Link } from '@/api/types';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { displayUrl } from '@/shared/format';

import { getLink, listLinks } from '../api';

const props = withDefaults(defineProps<{ modelValue: number | null; pickerLabel?: string }>(), {
  pickerLabel: 'Short link',
});
const emit = defineEmits<{ 'update:modelValue': [number | null] }>();

const store = useWorkspaceStore();
const options = ref<Link[]>([]);
const loading = ref(false);

// Quasar also calls this with the bare id while the chosen link is not loaded yet.
const label = (l: Link | number | null) =>
  l && typeof l === 'object'
    ? `${l.title || displayUrl(l.destination)} (${displayUrl(l.short_url)})`
    : '';

// Show the chosen link's label even before the user searches.
watch(
  () => props.modelValue,
  async (id) => {
    if (id == null || options.value.some((l) => l.id === id) || !store.currentId) return;
    try {
      options.value = [await getLink(store.currentId, id), ...options.value];
    } catch {
      // The link may be gone; the field stays empty.
    }
  },
  { immediate: true },
);

function filter(text: string, update: (fn: () => void) => void, abort: () => void) {
  if (!store.currentId) return abort();
  loading.value = true;
  listLinks(store.currentId, { q: text.trim() })
    .then((page) => update(() => (options.value = page.links)))
    .catch(() => abort())
    .finally(() => (loading.value = false));
}
</script>
