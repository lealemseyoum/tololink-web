<script setup lang="ts">
import { computed } from "vue";
import Editor from "../Editor.vue";
import { hostFor } from "../hosts";
import type { EditorTab } from "../router";

const props = defineProps<{ pageId: string; tab: EditorTab }>();
const host = computed(() => hostFor(props.pageId));
</script>

<template>
  <!-- Keyed by page only: switching tabs keeps the editor (and its undo history) mounted. -->
  <Editor :key="pageId" :host="host" :tab="tab" />
</template>
