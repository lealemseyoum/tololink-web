<template>
  <div class="relative w-full max-w-105">
    <Search class="text-muted-foreground pointer-events-none absolute top-2.5 left-2.5 size-4" />
    <Input
      v-model="text"
      class="bg-muted/50 px-9"
      placeholder="Search links"
      aria-label="Search links"
      data-test="global-search"
      @keydown.enter.prevent="seeAll"
      @keydown.esc="clear"
      @focus="focused = true"
      @blur="onBlur"
    />
    <button
      v-if="text"
      type="button"
      class="text-muted-foreground absolute top-2.5 right-2.5"
      aria-label="Clear search"
      @mousedown.prevent
      @click="clear"
    >
      <X class="size-4" />
    </button>
    <div
      v-if="open"
      class="bg-popover text-popover-foreground absolute top-full right-0 left-0 z-50 mt-1 min-w-80 overflow-hidden rounded-md border shadow-md"
      data-test="global-search-results"
    >
      <div
        v-if="results.isFetching.value && !hits.length"
        class="text-muted-foreground p-3 text-sm"
      >
        Searching…
      </div>
      <div v-else-if="!hits.length" class="text-muted-foreground p-3 text-sm">
        No links match “{{ term }}”.
      </div>
      <button
        v-for="link in hits"
        :key="link.id"
        type="button"
        class="hover:bg-accent flex w-full items-center gap-3 p-2.5 text-left"
        data-test="global-search-hit"
        @mousedown.prevent
        @click="openLink(link.id)"
      >
        <LinkIcon class="text-muted-foreground size-4 shrink-0" />
        <span class="min-w-0">
          <span class="block truncate text-sm">{{
            link.title || displayUrl(link.destination)
          }}</span>
          <span class="text-primary block truncate text-xs">{{ displayUrl(link.short_url) }}</span>
        </span>
      </button>
      <template v-if="hits.length">
        <Separator />
        <button
          type="button"
          class="text-primary hover:bg-accent w-full p-2.5 text-left text-sm"
          data-test="global-search-all"
          @mousedown.prevent
          @click="seeAll"
        >
          See all results in Links
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Link as LinkIcon, Search, X } from '@lucide/vue';
import { refDebounced } from '@vueuse/core';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { useLinks } from '@/features/links/queries';
import { displayUrl } from '@/shared/format';

const router = useRouter();
const raw = ref('');
const text = raw;
const debounced = refDebounced(raw, 250);
const focused = ref(false);
const term = computed(() => debounced.value.trim());
const results = useLinks(() => ({ q: term.value }));
const hits = computed(() =>
  term.value ? (results.data.value?.pages[0]?.links.slice(0, 5) ?? []) : [],
);
const open = computed(() => focused.value && raw.value.trim().length > 0);

function onBlur() {
  focused.value = false;
}
function clear() {
  raw.value = '';
}
function done() {
  focused.value = false;
  raw.value = '';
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
