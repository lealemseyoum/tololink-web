<script setup lang="ts">
import { getCatalog, type PageDocument } from "@tololink-pages/core";
import { fieldsFor, type JsonSchema } from "../schema-form/fields";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";

defineProps<{ store: EditorStore; assets: Record<string, string>; upload: Uploader | null }>();

const schemas = getCatalog().page_schemas;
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
