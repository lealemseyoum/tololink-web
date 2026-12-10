<script setup lang="ts">
import { computed } from "vue";
import { linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface LinkItem {
  id: string;
  label: string;
  description?: string;
  url: string;
  visible: boolean;
}

export interface LinkListProps {
  items: LinkItem[];
}

const props = defineProps<{ block: Block<LinkListProps> }>();
const env = useBlockEnv();
const items = computed(() =>
  props.block.props.items
    .filter((item) => item.visible)
    .map((item) => ({ ...item, href: linkHref(env, `${props.block.id}/${item.id}`, item.url) })),
);
</script>

<template>
  <nav class="tp-links-nav" aria-label="Links">
    <ul class="tp-links">
      <li v-for="item in items" :key="item.id">
        <a class="tp-button tp-links__item" :href="item.href" rel="noopener">
          <span class="tp-links__label">{{ item.label }}</span>
          <span v-if="item.description" class="tp-links__description">{{ item.description }}</span>
        </a>
      </li>
    </ul>
  </nav>
</template>
