<template>
  <FormField #default="{ invalid }" :label="pickerLabel" :error="error">
    <SearchableSelect
      :model-value="modelValue"
      :options="options"
      remote
      :loading="loading"
      :selected-label="selectedLabel"
      placeholder="Search your links"
      search-placeholder="Search links"
      empty-text="No links found"
      :invalid="invalid"
      data-test="link-picker"
      @search="search"
      @update:model-value="emit('update:modelValue', ($event as number | null) ?? null)"
    >
      <template #option="{ option }">
        <span class="min-w-0">
          <span class="block truncate">{{ option.label }}</span>
          <span class="text-muted-foreground block truncate text-xs">{{ option.searchText }}</span>
        </span>
      </template>
    </SearchableSelect>
  </FormField>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import type { Link } from '@/api/types';
import SearchableSelect, { type SearchableSelectOption } from '@/components/SearchableSelect.vue';
import FormField from '@/components/FormField.vue';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { displayUrl } from '@/shared/format';

import { getLink, listLinks } from '../api';

const props = withDefaults(
  defineProps<{
    modelValue: number | null;
    pickerLabel?: string;
    error?: string;
    noProducts?: boolean;
  }>(),
  { pickerLabel: 'Short link', error: '' },
);
const emit = defineEmits<{ 'update:modelValue': [number | null] }>();

const store = useWorkspaceStore();
const links = ref<Link[]>([]);
const loading = ref(false);

const label = (l: Link) => `${l.title || displayUrl(l.destination)} (${displayUrl(l.short_url)})`;
const options = computed<SearchableSelectOption<number>[]>(() =>
  links.value.map((l) => ({ value: l.id, label: label(l), searchText: displayUrl(l.short_url) })),
);
const selectedLabel = ref('');

// Show the chosen link's label even before the user searches.
watch(
  () => props.modelValue,
  async (id) => {
    if (id == null || links.value.some((l) => l.id === id) || !store.currentId) return;
    try {
      const link = await getLink(store.currentId, id);
      selectedLabel.value = label(link);
      links.value = [link, ...links.value];
    } catch {
      // The link may be gone; the field stays empty.
    }
  },
  { immediate: true },
);

function search(text: string) {
  if (!store.currentId) return;
  loading.value = true;
  listLinks(store.currentId, { q: text.trim() })
    .then((page) => (links.value = page.links.filter((l) => !props.noProducts || l.kind !== 'gs1')))
    .catch(() => undefined)
    .finally(() => (loading.value = false));
}
</script>
