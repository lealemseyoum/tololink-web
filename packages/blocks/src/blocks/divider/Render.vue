<script setup lang="ts">
import type { Block } from "../../types";

export interface DividerProps {
  kind: "line" | "space";
}

defineProps<{ block: Block<DividerProps> }>();
</script>

<template>
  <hr v-if="block.props.kind === 'line'" class="tp-divider" />
  <div v-else class="tp-spacer" aria-hidden="true" />
</template>
