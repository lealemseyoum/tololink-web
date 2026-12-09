<script setup lang="ts">
import { getBlockDefinition, type Block } from "@tololink-pages/core";
import { computed } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import type { EditorStore } from "../store";

const props = defineProps<{ store: EditorStore }>();

// VueDraggable wants a list it may reorder; the store applies the move as one undoable edit.
const list = computed(() => [...props.store.doc.value.blocks]);
const errorBlocks = computed(() => new Set(props.store.errors.value.map((e) => e.block_id).filter(Boolean)));

function title(block: Block): string {
  return getBlockDefinition(block.type)?.name ?? `Unknown block (${block.type})`;
}

function summary(block: Block): string {
  const p = block.props as Record<string, unknown>;
  for (const key of ["name", "headline", "text", "label", "title", "address", "alt"]) if (typeof p[key] === "string" && p[key]) return p[key] as string;
  const items = p["items"];
  return Array.isArray(items) ? `${items.length} item${items.length === 1 ? "" : "s"}` : "";
}

function onUpdate(event: { oldIndex?: number; newIndex?: number }): void {
  if (event.oldIndex !== undefined && event.newIndex !== undefined) props.store.moveBlock(event.oldIndex, event.newIndex);
}
</script>

<template>
  <q-list>
    <VueDraggable :model-value="list" handle=".block-list__handle" :animation="150" @update="onUpdate">
      <q-item
        v-for="block in list"
        :key="block.id"
        clickable
        dense
        :active="store.selectedId.value === block.id"
        class="block-list__item"
        :aria-label="`${title(block)}${block.visible ? '' : ' (hidden)'}${errorBlocks.has(block.id) ? ', has a problem' : ''}`"
        :aria-current="store.selectedId.value === block.id ? 'true' : undefined"
        :class="{ 'block-list__hidden': !block.visible }"
        @click="store.selectedId.value = block.id"
      >
        <q-item-section avatar class="block-list__handle" aria-hidden="true">
          <q-icon name="drag_indicator" />
        </q-item-section>
        <q-item-section>
          <q-item-label>
            {{ title(block) }}
            <q-icon v-if="errorBlocks.has(block.id)" name="error" color="negative" size="xs" />
          </q-item-label>
          <q-item-label caption lines="1">{{ summary(block) }}</q-item-label>
        </q-item-section>
        <q-item-section side>
          <div class="row no-wrap">
            <q-btn flat round dense size="sm" :icon="block.visible ? 'visibility' : 'visibility_off'" :aria-label="block.visible ? 'Hide' : 'Show'" @click.stop="store.toggleVisible(block.id)" />
            <q-btn flat round dense size="sm" icon="content_copy" aria-label="Duplicate" @click.stop="store.duplicateBlock(block.id)" />
            <q-btn flat round dense size="sm" icon="delete" aria-label="Delete" :disable="store.isRequired(block)" @click.stop="store.removeBlock(block.id)" />
          </div>
        </q-item-section>
      </q-item>
    </VueDraggable>
  </q-list>
</template>

<style scoped>
.block-list__handle { cursor: grab; min-width: 32px; }
.block-list__hidden { opacity: 0.5; }
</style>
