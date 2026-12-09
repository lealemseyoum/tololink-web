<script setup lang="ts">
import type { Block } from "./types";

defineProps<{ block: Block }>();
</script>

<template>
  <div class="tp-unknown" role="note">Unsupported block "{{ block.type }}". Its content is kept.</div>
</template>
