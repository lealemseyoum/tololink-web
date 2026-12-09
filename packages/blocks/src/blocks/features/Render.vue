<script setup lang="ts">
import { computed } from "vue";
import type { Block } from "../../types";

export interface FeaturesProps {
  items: { id: string; title: string; text?: string }[];
}

const props = defineProps<{ block: Block<FeaturesProps> }>();
const columns = computed(() => String(props.block.responsive?.wide?.["columns"] ?? "3"));
const align = computed(() => props.block.style?.["align"] ?? "center");
</script>

<template>
  <ul class="tp-grid tp-features" :class="[`tp-grid--wide-${columns}`, `tp-align--${align}`]">
    <li v-for="item in block.props.items" :key="item.id" class="tp-feature">
      <h3 class="tp-feature__title">{{ item.title }}</h3>
      <p v-if="item.text" class="tp-feature__text">{{ item.text }}</p>
    </li>
  </ul>
</template>
