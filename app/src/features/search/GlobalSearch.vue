<template>
  <q-input
    ref="inputRef"
    v-model="text"
    dense
    outlined
    debounce="250"
    placeholder="Search links"
    class="global-search"
    bg-color="grey-1"
    aria-label="Search links"
    data-test="global-search"
    @keydown.enter.prevent="seeAll"
    @keydown.esc="clear"
    @focus="focused = true"
    @blur="onBlur"
  >
    <template #prepend><q-icon name="search" /></template>
    <template v-if="text" #append>
      <q-icon name="close" class="cursor-pointer" aria-label="Clear search" @click="clear" />
    </template>
    <q-menu
      :model-value="open"
      no-focus
      no-refocus
      fit
      anchor="bottom left"
      self="top left"
      :offset="[0, 4]"
      no-parent-event
    >
      <q-list style="min-width: 320px" data-test="global-search-results">
        <q-item v-if="results.isFetching.value && !hits.length">
          <q-item-section class="text-grey-7">Searching…</q-item-section>
        </q-item>
        <q-item v-else-if="!hits.length">
          <q-item-section class="text-grey-7">No links match “{{ term }}”.</q-item-section>
        </q-item>
        <q-item
          v-for="link in hits"
          :key="link.id"
          clickable
          data-test="global-search-hit"
          @mousedown.prevent
          @click="openLink(link.id)"
        >
          <q-item-section avatar><q-icon name="link" color="grey-7" /></q-item-section>
          <q-item-section>
            <q-item-label class="ellipsis">{{
              link.title || displayUrl(link.destination)
            }}</q-item-label>
            <q-item-label caption class="text-primary ellipsis">{{
              displayUrl(link.short_url)
            }}</q-item-label>
          </q-item-section>
        </q-item>
        <q-separator v-if="hits.length" />
        <q-item
          v-if="hits.length"
          clickable
          data-test="global-search-all"
          @mousedown.prevent
          @click="seeAll"
        >
          <q-item-section class="text-primary">See all results in Links</q-item-section>
        </q-item>
      </q-list>
    </q-menu>
  </q-input>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { useLinks } from '@/features/links/queries';
import { displayUrl } from '@/shared/format';

const router = useRouter();
const text = ref<string | number | null>('');
const focused = ref(false);
const term = computed(() => String(text.value ?? '').trim());
const results = useLinks(() => ({ q: term.value }));
const hits = computed(() =>
  term.value ? (results.data.value?.pages[0]?.links.slice(0, 5) ?? []) : [],
);
const open = computed(() => focused.value && term.value.length > 0);

function onBlur() {
  focused.value = false;
}
function clear() {
  text.value = '';
}
function done() {
  focused.value = false;
  text.value = '';
}
function openLink(id: number) {
  done();
  void router.push({ name: 'link-details', params: { id } });
}
function seeAll() {
  const q = term.value;
  if (!q) return;
  done();
  void router.push({ name: 'links', query: { q } });
}
</script>

<style scoped>
.global-search {
  width: 100%;
  max-width: 420px;
}
</style>
