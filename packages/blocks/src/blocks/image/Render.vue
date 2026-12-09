<script setup lang="ts">
import { computed } from "vue";
import { assetUrl, linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

interface ImageProps {
  asset_id: string | null;
  alt: string;
  aspect: "auto" | "1:1" | "4:3" | "16:9";
  url?: string;
}

const props = defineProps<{ block: Block<ImageProps> }>();
const env = useBlockEnv();
const src = computed(() => assetUrl(env, props.block.props.asset_id));
const href = computed(() => (props.block.props.url ? linkHref(env, props.block.id, props.block.props.url) : undefined));
const wideAspect = computed(() => props.block.responsive?.wide?.["aspect"]);
</script>

<template>
  <figure v-if="src" class="tp-image" :class="[`tp-image--${block.props.aspect.replace(':', 'x')}`, wideAspect ? `tp-image--wide-${String(wideAspect).replace(':', 'x')}` : '']">
    <a v-if="href" :href="href" rel="noopener"><img :src="src" :alt="block.props.alt" loading="lazy" decoding="async" /></a>
    <img v-else :src="src" :alt="block.props.alt" loading="lazy" decoding="async" />
  </figure>
</template>
