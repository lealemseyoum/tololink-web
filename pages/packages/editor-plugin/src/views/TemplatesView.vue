<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { createFromTemplate, getCatalog } from "@tololink-pages/core";
import { Plus, X } from "@lucide/vue";
import { computed } from "vue";
import { iconFor } from "../icons";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { useRoute, useRouter } from "vue-router";
import PageThumbnail from "../components/PageThumbnail.vue";
import { usePages } from "../config";

/** Step 1 of creating a page: pick a template (or start from scratch), filtered by page type. */
const route = useRoute();
const router = useRouter();
const { names } = usePages();
const catalog = getCatalog();

const type = computed(() => {
  const t = route.query["type"];
  return typeof t === "string" && catalog.page_types.some((p) => p.type_id === t) ? t : null;
});
const typeName = (id: string) => catalog.page_types.find((t) => t.type_id === id)?.name ?? id;
const shown = computed(() => catalog.templates.filter((t) => !type.value || t.page_type_id === type.value));
const previews = Object.fromEntries(catalog.templates.map((t) => [t.template_id, createFromTemplate(t.template_id) as unknown as PageDocument]));

function filter(id: string | null): void {
  void router.replace({ name: names.templates, query: id ? { type: id } : {} });
}

function useTemplate(id: string): void {
  void router.push({ name: names.setup, query: { template: id } });
}

function scratch(pageType: string): void {
  void router.push({ name: names.setup, query: { blank: pageType } });
}
</script>

<template>
  <div class="tlp-root picker">
    <header class="picker__header">
      <div>
        <h1 class="ed-page-title">Choose a template</h1>
        <p class="ed-muted mt-2 mb-0">You can change the content, colours and layout later.</p>
      </div>
      <Button variant="ghost" size="icon" aria-label="Close and go back to your pages" as-child>
        <router-link :to="{ name: names.list }"><X /></router-link>
      </Button>
    </header>

    <div class="picker__body">
      <nav class="picker__filters" aria-label="Filter templates">
        <DropdownMenu v-if="!type">
          <DropdownMenuTrigger as-child>
            <Button variant="outline" class="mb-4 w-full text-primary"><Plus />Start from scratch</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent class="tlp-root">
            <DropdownMenuLabel>Blank page of type</DropdownMenuLabel>
            <DropdownMenuItem v-for="t in catalog.page_types" :key="t.type_id" @select="scratch(t.type_id)"><component :is="iconFor(t.icon)" />{{ t.name }}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button v-else variant="outline" class="mb-4 w-full text-primary" @click="scratch(type)"><Plus />Start from scratch</Button>
        <ul class="filters">
          <li><button type="button" class="filter" :class="{ 'filters__active': !type }" @click="filter(null)">All templates</button></li>
          <li class="filters__header">By page type</li>
          <li v-for="t in catalog.page_types" :key="t.type_id">
            <button type="button" class="filter" :class="{ 'filters__active': type === t.type_id }" @click="filter(t.type_id)">{{ t.name }}</button>
          </li>
        </ul>
      </nav>

      <ul class="picker__grid" aria-label="Templates">
        <li v-for="t in shown" :key="t.template_id" class="template">
          <button type="button" class="template__card ed-focus" :aria-label="`Use the ${t.name} template (${typeName(t.page_type_id)})`" @click="useTemplate(t.template_id)">
            <PageThumbnail :doc="previews[t.template_id]!" :scale="0.62" :height="380" />
            <span class="template__use">Use template</span>
          </button>
          <div class="mt-2">
            <div class="font-bold">{{ t.name }}</div>
            <div class="ed-muted text-xs">{{ typeName(t.page_type_id) }} · {{ t.description }}</div>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.picker { min-height: calc(100dvh - var(--tlp-header-height, 56px)); background: var(--ed-card); color: var(--ed-text); padding: 24px clamp(16px, 4vw, 40px); }
.picker__header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
.picker__body { display: grid; grid-template-columns: 220px 1fr; gap: 32px; align-items: start; }
.picker__filters { position: sticky; top: 24px; }
.filters { list-style: none; margin: 0; padding: 0; }
.filter { display: block; width: 100%; padding: 8px 12px; border: 0; border-radius: 8px; background: none; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.filter:hover { background: var(--ed-canvas); }
.filters__header { padding: 16px 12px 4px; font-weight: 700; font-size: 0.875rem; }
.filter.filters__active { background: var(--ed-primary-soft); color: var(--ed-primary); font-weight: 600; }
.picker__grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 24px; }
.template__card { position: relative; display: block; padding: 0; border: 1px solid var(--ed-border); border-radius: 16px; background: var(--ed-card); cursor: pointer; overflow: hidden; transition: box-shadow 0.15s ease, transform 0.15s ease; }
.template__card:hover { box-shadow: 0 8px 24px rgba(20, 30, 60, 0.14); transform: translateY(-2px); }
.template__use { position: absolute; left: 12px; right: 12px; bottom: 12px; padding: 10px; border-radius: 8px; background: var(--ed-primary); color: #fff; font-weight: 600; opacity: 0; transition: opacity 0.15s ease; }
.template__card:hover .template__use, .template__card:focus-visible .template__use { opacity: 1; }
@media (hover: none) { .template__use { opacity: 1; } }
@media (max-width: 719px) {
  .picker__body { grid-template-columns: 1fr; }
  .picker__filters { position: static; }
  .filters { display: flex; flex-wrap: wrap; gap: 4px; }
  .filters__header { display: none; }
  .filter { width: auto; }
  .template { justify-self: center; }
}
</style>
