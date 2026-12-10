<script setup lang="ts">
import { computed } from "vue";
import { headingLevel, imageAttrs, imageLoading, linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface HeroProps {
  tagline?: string;
  headline: string;
  text?: string;
  asset_id?: string | null;
  alt: string;
  cta_label?: string;
  cta_url?: string;
}

const props = defineProps<{ block: Block<HeroProps> }>();
const env = useBlockEnv();
const img = computed(() => imageAttrs(env, props.block.props.asset_id, env.pageWidth));
const href = computed(() => (props.block.props.cta_url ? linkHref(env, props.block.id, props.block.props.cta_url) : undefined));
const layout = computed(() => String(props.block.responsive?.wide?.["layout"] ?? "stacked").replace("_", "-"));
const level = computed(() => headingLevel(env, props.block.id, 1));
const align = computed(() => props.block.style?.["align"] ?? "center");
</script>

<template>
  <header class="tp-hero" :class="[`tp-hero--wide-${layout}`, `tp-align--${align}`, img ? 'tp-hero--with-image' : '']">
    <div class="tp-hero__text">
      <p v-if="block.props.tagline" class="tp-hero__tagline">{{ block.props.tagline }}</p>
      <component :is="`h${level}`" class="tp-hero__headline">{{ block.props.headline }}</component>
      <p v-if="block.props.text" class="tp-hero__body">{{ block.props.text }}</p>
      <a v-if="href && block.props.cta_label" class="tp-button tp-hero__cta" :href="href" rel="noopener">{{ block.props.cta_label }}</a>
    </div>
    <img v-if="img" class="tp-hero__image" v-bind="{ ...img, ...imageLoading(env, block.id) }" :alt="block.props.alt" decoding="async" />
  </header>
</template>
