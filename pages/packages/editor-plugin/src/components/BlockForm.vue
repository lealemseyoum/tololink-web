<script setup lang="ts">
import { getCatalog, type Block } from "@tololink-pages/core";
import { computed } from "vue";
import { Alert } from "../ui/alert";
import { blockEditors } from "../block-editors";
import { fieldsFor, labelFor, type JsonSchema } from "../schema-form/fields";
import BlockLayoutSettings from "./BlockLayoutSettings.vue";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";

/** The fields of one block, shown inside its card in the Build tab. */
const props = defineProps<{ store: EditorStore; block: Block; assets: Record<string, string>; upload: Uploader | null }>();

const catalogBlock = computed(() => getCatalog().blocks.find((b) => b.type === props.block.type));
const custom = computed(() => blockEditors[props.block.type]);
const fields = computed(() => (catalogBlock.value ? fieldsFor(catalogBlock.value.schema as JsonSchema) : []));

/** Validation messages for this block, keyed by the prop they belong to ("" for the block itself). */
const errors = computed(() => {
  const out: Record<string, string> = {};
  for (const e of props.store.errors.value) {
    if (e.block_id !== props.block.id) continue;
    const propsAt = e.path.indexOf("props");
    const key = propsAt >= 0 ? String(e.path[propsAt + 1] ?? "") : "";
    out[key] ??= e.message;
  }
  return out;
});

/** Every problem in this block as a readable line, e.g. "Item 2, name: too short". */
const problems = computed(() =>
  props.store.errors.value
    .filter((e) => e.block_id === props.block.id)
    .map((e) => {
      const rest = e.path.slice(e.path.indexOf("props") + 1);
      const [key, index, field] = rest;
      if (e.path.indexOf("props") < 0 || key === undefined) return e.message;
      if (typeof index === "number") return `Item ${index + 1}${field !== undefined ? `, ${labelFor(String(field)).toLowerCase()}` : ""}: ${e.message}`;
      return `${labelFor(String(key))}: ${e.message}`;
    }),
);

function update(value: Record<string, unknown>): void {
  props.store.updateBlock(props.block.id, { props: value });
}
</script>

<template>
  <div>
    <Alert v-for="(message, i) in problems" :key="i" variant="destructive" class="mb-2" role="alert">{{ message }}</Alert>
    <div v-if="!catalogBlock" class="ed-muted">This block type isn't known to this version of the editor, so it can't be edited. It won't appear on the published page.</div>
    <component :is="custom" v-else-if="custom" :key="block.id" :model-value="block.props" @update:model-value="update" />
    <SchemaForm v-else :key="block.id" :fields="fields" :model-value="block.props" :assets="assets" :upload="upload" :errors="errors" @update:model-value="update" />
    <BlockLayoutSettings v-if="catalogBlock" :store="store" :block="block" :style-options="catalogBlock.style" :wide-options="catalogBlock.responsive" />
  </div>
</template>
