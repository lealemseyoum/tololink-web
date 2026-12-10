<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { usePages } from "../config";
import type { PagesContext } from "../contract";
import Editor from "../Editor.vue";
import type { EditorTab } from "../routes";

const props = defineProps<{ pageId: string; tab: EditorTab }>();
const { host: pagesHost } = usePages();
const host = computed(() => pagesHost.editorHost(props.pageId));
/** The plan's upload limit and whether this member may edit; the editor opens without them. */
const context = ref<PagesContext | null>(null);
onMounted(async () => {
  try {
    context.value = await pagesHost.getContext();
  } catch {
    // Not fatal: the editor works without the context and the host still enforces its rules.
  }
});
</script>

<template>
  <!-- Keyed by page only: switching tabs keeps the editor (and its undo history) mounted. -->
  <Editor
    :key="pageId"
    :host="host"
    :tab="tab"
    :read-only="context ? !context.can_edit : false"
    :upload-max-bytes="context?.upload_max_bytes ?? null"
  />
</template>
