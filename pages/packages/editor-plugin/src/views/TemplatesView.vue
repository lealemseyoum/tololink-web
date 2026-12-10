<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { createFromTemplate, getCatalog } from "@tololink-pages/core";
import { computed } from "vue";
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
        <p class="ed-muted q-mt-sm q-mb-none">You can change the content, colours and layout later.</p>
      </div>
      <q-btn flat round icon="close" aria-label="Close and go back to your pages" :to="{ name: names.list }" />
    </header>

    <div class="picker__body">
      <nav class="picker__filters" aria-label="Filter templates">
        <q-btn-dropdown v-if="!type" outline no-caps color="primary" icon="add" label="Start from scratch" class="full-width q-mb-md">
          <q-list>
            <q-item-label header>Blank page of type</q-item-label>
            <q-item v-for="t in catalog.page_types" :key="t.type_id" v-close-popup clickable @click="scratch(t.type_id)">
              <q-item-section avatar><q-icon :name="t.icon" /></q-item-section>
              <q-item-section>{{ t.name }}</q-item-section>
            </q-item>
          </q-list>
        </q-btn-dropdown>
        <q-btn v-else outline no-caps color="primary" icon="add" label="Start from scratch" class="full-width q-mb-md" @click="scratch(type)" />
        <q-list dense class="filters">
          <q-item clickable :active="!type" active-class="filters__active" @click="filter(null)">
            <q-item-section>All templates</q-item-section>
          </q-item>
          <q-item-label header class="q-pt-md q-pb-xs text-weight-bold">By page type</q-item-label>
          <q-item v-for="t in catalog.page_types" :key="t.type_id" clickable :active="type === t.type_id" active-class="filters__active" @click="filter(t.type_id)">
            <q-item-section>{{ t.name }}</q-item-section>
          </q-item>
        </q-list>
      </nav>

      <ul class="picker__grid" aria-label="Templates">
        <li v-for="t in shown" :key="t.template_id" class="template">
          <button type="button" class="template__card ed-focus" :aria-label="`Use the ${t.name} template (${typeName(t.page_type_id)})`" @click="useTemplate(t.template_id)">
            <PageThumbnail :doc="previews[t.template_id]!" :scale="0.62" :height="380" />
            <span class="template__use">Use template</span>
          </button>
          <div class="q-mt-sm">
            <div class="text-weight-bold">{{ t.name }}</div>
            <div class="text-caption ed-muted">{{ typeName(t.page_type_id) }} · {{ t.description }}</div>
          </div>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.picker { min-height: inherit; background: var(--ed-card); color: var(--ed-text); padding: 24px clamp(16px, 4vw, 40px); }
.picker__header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; margin-bottom: 24px; }
.picker__body { display: grid; grid-template-columns: 220px 1fr; gap: 32px; align-items: start; }
.picker__filters { position: sticky; top: 24px; }
.filters :deep(.q-item) { border-radius: 8px; }
.filters :deep(.filters__active) { background: var(--ed-primary-soft); color: var(--ed-primary); font-weight: 600; }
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
  .filters :deep(.q-item__label--header) { display: none; }
  .template { justify-self: center; }
}
</style>
