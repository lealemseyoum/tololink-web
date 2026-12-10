<script setup lang="ts">
import type { Block } from "../../types";

export interface HeadingProps {
  text: string;
  level?: 2 | 3;
}

defineProps<{ block: Block<HeadingProps> }>();
</script>

<template>
  <component :is="block.props.level === 3 ? 'h3' : 'h2'" class="tp-heading" :class="block.style?.['align'] ? `tp-align--${block.style['align']}` : ''">
    {{ block.props.text }}
  </component>
</template>
