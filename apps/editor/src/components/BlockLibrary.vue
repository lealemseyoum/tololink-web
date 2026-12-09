<script setup lang="ts">
import { BLOCK_CATEGORIES, getBlockDefinition } from "@tololink-pages/core";
import { computed } from "vue";
import type { EditorStore } from "../store";

const props = defineProps<{ store: EditorStore }>();

// Only the blocks this page type allows, in the page type's order.
const available = computed(() =>
  (props.store.pageType.value?.allowed_blocks ?? []).map((type) => getBlockDefinition(type)).filter((d) => d !== undefined),
);
// Grouped by category, so a longer list stays easy to scan.
const groups = computed(() =>
  BLOCK_CATEGORIES.map((c) => ({ ...c, blocks: available.value.filter((d) => d.category === c.id) })).filter((g) => g.blocks.length),
);
</script>

<template>
  <q-btn-dropdown color="primary" icon="add" label="Add block" unelevated no-caps>
    <q-list style="min-width: 260px; max-width: 360px">
      <template v-for="group in groups" :key="group.id">
        <q-item-label header class="q-pb-xs">{{ group.name }}</q-item-label>
        <q-item v-for="def in group.blocks" :key="def.type" v-close-popup clickable @click="store.addBlock(def.type)">
          <q-item-section avatar><q-icon :name="def.icon" /></q-item-section>
          <q-item-section>
            <q-item-label>{{ def.name }}</q-item-label>
            <q-item-label caption>{{ def.description }}</q-item-label>
          </q-item-section>
        </q-item>
      </template>
    </q-list>
  </q-btn-dropdown>
</template>
