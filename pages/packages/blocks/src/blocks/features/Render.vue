<script setup lang="ts">
import { computed } from "vue";
import { headingLevel, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface FeaturesProps {
  items: { id: string; title: string; text?: string }[];
}

const props = defineProps<{ block: Block<FeaturesProps> }>();
const env = useBlockEnv();
const level = computed(() => headingLevel(env, props.block.id, 3));
const columns = computed(() => String(props.block.responsive?.wide?.["columns"] ?? "3"));
const align = computed(() => props.block.style?.["align"] ?? "center");
</script>

<template>
  <section class="tp-features-section" aria-label="Highlights">
    <ul class="tp-grid tp-features" :class="[`tp-grid--wide-${columns}`, `tp-align--${align}`]">
      <li v-for="item in block.props.items" :key="item.id">
        <article class="tp-feature tp-card tp-card--outlined">
          <component :is="`h${level}`" class="tp-feature__title">{{ item.title }}</component>
          <p v-if="item.text" class="tp-feature__text">{{ item.text }}</p>
        </article>
      </li>
    </ul>
  </section>
</template>
