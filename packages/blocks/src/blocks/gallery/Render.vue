<script setup lang="ts">
import { computed } from "vue";
import { imageAttrs, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface GalleryProps {
  aspect: "1:1" | "4:3" | "16:9";
  items: { id: string; asset_id: string | null; alt: string; caption?: string }[];
}

const props = defineProps<{ block: Block<GalleryProps> }>();
const env = useBlockEnv();
const columns = computed(() => String(props.block.responsive?.wide?.["columns"] ?? "3"));
const width = computed(() => Math.ceil(env.pageWidth / 2));
// Published pages skip photos that haven't been uploaded; the preview shows a placeholder.
const items = computed(() =>
  props.block.props.items
    .map((item) => ({ ...item, img: imageAttrs(env, item.asset_id, width.value) }))
    .filter((item) => item.img || env.mode === "preview"),
);
</script>

<template>
  <section v-if="items.length" class="tp-gallery-section" aria-label="Gallery">
    <ul class="tp-grid tp-gallery" :class="[`tp-grid--wide-${columns}`, `tp-gallery--${block.props.aspect.replace(':', 'x')}`]">
      <li v-for="item in items" :key="item.id">
        <figure class="tp-gallery__item">
          <img v-if="item.img" v-bind="item.img" :alt="item.alt" loading="lazy" decoding="async" />
          <div v-else class="tp-gallery__placeholder" aria-hidden="true" />
          <figcaption v-if="item.caption">{{ item.caption }}</figcaption>
        </figure>
      </li>
    </ul>
  </section>
</template>
