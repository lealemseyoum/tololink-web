<script setup lang="ts">
import { getBlockDefinition } from "@tololink-pages/core";
import { computed } from "vue";
import type { EditorStore } from "../store";

const props = defineProps<{ store: EditorStore }>();

// Only the blocks this page type allows, in the page type's order.
const available = computed(() =>
  (props.store.pageType.value?.allowed_blocks ?? []).map((type) => getBlockDefinition(type)).filter((d) => d !== undefined),
);
</script>

<template>
  <q-btn-dropdown color="primary" icon="add" label="Add block" unelevated no-caps>
    <q-list style="min-width: 260px">
      <q-item v-for="def in available" :key="def.type" v-close-popup clickable @click="store.addBlock(def.type)">
        <q-item-section avatar><q-icon :name="def.icon" /></q-item-section>
        <q-item-section>
          <q-item-label>{{ def.name }}</q-item-label>
          <q-item-label caption>{{ def.description }}</q-item-label>
        </q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
</template>
