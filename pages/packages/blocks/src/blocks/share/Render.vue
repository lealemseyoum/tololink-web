<script setup lang="ts">
import type { Block } from "../../types";

defineProps<{ block: Block<{ label: string }> }>();
</script>

<template>
  <!-- The page script opens the share sheet, or copies the address where sharing isn't supported. -->
  <button type="button" class="tp-button tp-button--secondary" data-track="share" data-share :data-key="block.id">
    {{ block.props.label }}
  </button>
</template>
