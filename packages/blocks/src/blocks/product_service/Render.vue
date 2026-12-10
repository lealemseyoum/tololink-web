<script setup lang="ts">
import { computed } from "vue";
import { headingLevel, imageAttrs, imageLoading, linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface ProductItem {
  id: string;
  name: string;
  description?: string;
  asset_id?: string | null;
  price?: string;
  price_label?: string;
  category?: string;
  cta_label?: string;
  cta_url?: string;
  visible: boolean;
}

const props = defineProps<{ block: Block<{ items: ProductItem[] }> }>();
const env = useBlockEnv();
const level = computed(() => headingLevel(env, props.block.id, 3));
const columns = computed(() => String(props.block.responsive?.wide?.["columns"] ?? "2"));
// Images are shown at most half the page wide once there are two columns.
const imageWidth = computed(() => (columns.value === "1" ? env.pageWidth : Math.ceil(env.pageWidth / 2)));
const items = computed(() =>
  props.block.props.items
    .filter((item) => item.visible)
    .map((item) => ({
      ...item,
      img: imageAttrs(env, item.asset_id, imageWidth.value),
      href: item.cta_url ? linkHref(env, `${props.block.id}/${item.id}`, item.cta_url) : undefined,
      priceText: [item.price, item.price_label].filter(Boolean).join(" "),
    })),
);
const firstImage = computed(() => items.value.findIndex((item) => item.img));
</script>

<template>
  <section class="tp-products-section" aria-label="Products and services">
    <ul class="tp-grid tp-products" :class="`tp-grid--wide-${columns}`">
      <li v-for="(item, index) in items" :key="item.id">
        <article class="tp-product tp-card">
          <img v-if="item.img" class="tp-product__image" v-bind="{ ...item.img, ...imageLoading(env, block.id, index === firstImage) }" :alt="item.name" decoding="async" />
          <div class="tp-product__body">
            <p v-if="item.category" class="tp-product__category">{{ item.category }}</p>
            <component :is="`h${level}`" class="tp-product__name">{{ item.name }}</component>
            <p v-if="item.description" class="tp-product__description">{{ item.description }}</p>
            <p v-if="item.priceText" class="tp-product__price">{{ item.priceText }}</p>
            <a v-if="item.href" class="tp-button tp-product__cta" :href="item.href" rel="noopener">{{ item.cta_label || "Learn more" }}</a>
          </div>
        </article>
      </li>
    </ul>
  </section>
</template>
