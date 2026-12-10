<script setup lang="ts">
import { getCatalog, type Seo } from "@tololink-pages/core";
import { fieldsFor, type JsonSchema } from "../schema-form/fields";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";

/** The Settings tab: the page's name and how it shows in search results and link previews. */
const props = defineProps<{ store: EditorStore; assets: Record<string, string>; upload: Uploader | null }>();
const fields = fieldsFor(getCatalog().page_schemas.seo as JsonSchema);

function errorsFor(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of props.store.errors.value) if (e.path[0] === "seo" && e.path[1] !== undefined) out[String(e.path[1])] ??= e.message;
  return out;
}
</script>

<template>
  <section class="ed-card q-pa-md" aria-labelledby="settings-seo">
    <h2 id="settings-seo" class="ed-section-title">Search and sharing</h2>
    <p class="ed-muted text-caption">The title is also the page's name in your pages list. Search engines and link previews (Telegram, WhatsApp, Facebook) show the title, description and sharing image.</p>
    <SchemaForm
      :fields="fields"
      :model-value="store.doc.value.seo"
      :assets="assets"
      :upload="upload"
      :errors="errorsFor()"
      @update:model-value="(v) => store.updatePage({ seo: v as Seo })"
    />
  </section>
</template>
