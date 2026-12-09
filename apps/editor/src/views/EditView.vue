<script setup lang="ts">
import { computed } from "vue";
import Editor from "../Editor.vue";
import { hostFor } from "../hosts";

const props = defineProps<{ pageId: string }>();
const host = computed(() => hostFor(props.pageId));
</script>

<template>
  <Editor :key="pageId" :host="host" />
</template>
