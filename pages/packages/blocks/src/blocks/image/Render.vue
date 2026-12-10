<script setup lang="ts">
import { computed } from "vue";
import { imageAttrs, imageLoading, linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

interface ImageProps {
  asset_id: string | null;
  alt: string;
  aspect: "auto" | "1:1" | "4:3" | "16:9";
  url?: string;
}

const props = defineProps<{ block: Block<ImageProps> }>();
const env = useBlockEnv();
const img = computed(() => imageAttrs(env, props.block.props.asset_id, env.pageWidth));
const href = computed(() => (props.block.props.url ? linkHref(env, props.block.id, props.block.props.url) : undefined));
const wideAspect = computed(() => props.block.responsive?.wide?.["aspect"]);
</script>

<template>
  <figure v-if="img" class="tp-image" :class="[`tp-image--${block.props.aspect.replace(':', 'x')}`, wideAspect ? `tp-image--wide-${String(wideAspect).replace(':', 'x')}` : '']">
    <a v-if="href" :href="href" rel="noopener"><img v-bind="{ ...img, ...imageLoading(env, block.id) }" :alt="block.props.alt" decoding="async" /></a>
    <img v-else v-bind="{ ...img, ...imageLoading(env, block.id) }" :alt="block.props.alt" decoding="async" />
  </figure>
</template>
