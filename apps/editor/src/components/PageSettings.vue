<script setup lang="ts">
import { getCatalog, type PageDocument } from "@tololink-pages/core";
import { fieldsFor, type JsonSchema } from "../schema-form/fields";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";

defineProps<{ store: EditorStore; assets: Record<string, string>; upload: Uploader | null }>();

const catalog = getCatalog();
const schemas = catalog.page_schemas;
const presets = catalog.theme_presets;

function applyPreset(store: EditorStore, preset: (typeof presets)[number]): void {
  const { appearance, primary, background, text } = preset;
  store.updatePage({ theme: { ...store.doc.value.theme, appearance, primary, background, text } });
}

function isActive(store: EditorStore, preset: (typeof presets)[number]): boolean {
  const t = store.doc.value.theme;
  return t.primary === preset.primary && t.background === preset.background && t.text === preset.text;
}
const sections = [
  { key: "theme", label: "Theme", fields: fieldsFor(schemas.theme as JsonSchema) },
  { key: "layout", label: "Layout", fields: fieldsFor(schemas.layout as JsonSchema) },
  { key: "seo", label: "Search and sharing", fields: fieldsFor(schemas.seo as JsonSchema) },
] as const;
</script>

<template>
  <div class="q-pa-md column q-gutter-md">
    <div v-for="section in sections" :key="section.key">
      <div class="text-subtitle1 q-mb-sm">{{ section.label }}</div>
      <div v-if="section.key === 'theme'" class="row q-gutter-sm q-mb-md" role="group" aria-label="Colour presets">
        <button
          v-for="p in presets"
          :key="p.id"
          type="button"
          class="preset"
          :class="{ 'preset--active': isActive(store, p) }"
          :style="{ background: p.background, color: p.text, borderColor: p.primary }"
          :aria-pressed="isActive(store, p)"
          :title="p.name"
          @click="applyPreset(store, p)"
        >
          <span class="preset__dot" :style="{ background: p.primary }" />
          {{ p.name }}
        </button>
      </div>
      <SchemaForm
        :fields="section.fields"
        :model-value="store.doc.value[section.key] as Record<string, unknown>"
        :assets="assets"
        :upload="upload"
        @update:model-value="(v) => store.updatePage({ [section.key]: v } as Partial<PageDocument>)"
      />
    </div>
  </div>
</template>

<style scoped>
.preset { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 2px solid; border-radius: 999px; font: inherit; font-size: 0.8rem; cursor: pointer; }
.preset--active { outline: 2px solid #1976d2; outline-offset: 2px; }
.preset:focus-visible { outline: 3px solid #1976d2; outline-offset: 2px; }
.preset__dot { width: 12px; height: 12px; border-radius: 50%; }
</style>
