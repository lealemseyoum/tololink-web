<script setup lang="ts">
import { getCatalog } from "@tololink-pages/core";
import { computed } from "vue";
import { blockEditors } from "../block-editors";
import { fieldsFor, type JsonSchema } from "../schema-form/fields";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";

const props = defineProps<{ store: EditorStore; assets: Record<string, string>; upload: Uploader | null }>();

const block = computed(() => props.store.selected.value);
const catalogBlock = computed(() => getCatalog().blocks.find((b) => b.type === block.value?.type));
const custom = computed(() => (block.value ? blockEditors[block.value.type] : undefined));
const fields = computed(() => (catalogBlock.value ? fieldsFor(catalogBlock.value.schema as JsonSchema) : []));

/** Validation messages for this block, keyed by the prop they belong to ("" for the block itself). */
const errors = computed(() => {
  const out: Record<string, string> = {};
  for (const e of props.store.errors.value) {
    if (e.block_id !== block.value?.id) continue;
    const propsAt = e.path.indexOf("props");
    const key = propsAt >= 0 ? String(e.path[propsAt + 1] ?? "") : "";
    out[key] ??= e.message;
  }
  return out;
});

function update(value: Record<string, unknown>): void {
  if (block.value) props.store.updateBlock(block.value.id, { props: value });
}
</script>

<template>
  <div v-if="block" class="q-pa-md">
    <div class="text-h6 q-mb-xs">{{ catalogBlock?.name ?? block.type }}</div>
    <div class="text-caption text-grey-7 q-mb-md">{{ catalogBlock?.description }}</div>
    <q-banner v-for="(message, key) in errors" :key="key" dense class="bg-red-1 text-negative q-mb-sm">{{ key ? `${key}: ` : "" }}{{ message }}</q-banner>
    <div v-if="!catalogBlock" class="text-grey-7">This block type isn't known to this version of the editor, so it can't be edited. It won't appear on the published page.</div>
    <component :is="custom" v-else-if="custom" :key="block.id" :model-value="block.props" @update:model-value="update" />
    <SchemaForm v-else :key="block.id" :fields="fields" :model-value="block.props" :assets="assets" :upload="upload" :errors="errors" @update:model-value="update" />
  </div>
  <div v-else class="q-pa-md text-grey-7">Select a block in the list or the preview to edit it.</div>
</template>
