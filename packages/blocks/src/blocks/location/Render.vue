<script setup lang="ts">
import { mapSearchUrl } from "@tololink-pages/core";
import { computed } from "vue";
import { linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface LocationProps {
  title?: string;
  address: string;
  hours?: string;
  map_url?: string;
  link_label: string;
}

const props = defineProps<{ block: Block<LocationProps> }>();
const env = useBlockEnv();
const href = computed(() => linkHref(env, props.block.id, props.block.props.map_url ?? mapSearchUrl(props.block.props.address)));
</script>

<template>
  <section class="tp-location">
    <h2 v-if="block.props.title" class="tp-heading">{{ block.props.title }}</h2>
    <address class="tp-location__address">{{ block.props.address }}</address>
    <p v-if="block.props.hours" class="tp-location__hours">{{ block.props.hours }}</p>
    <a class="tp-button tp-button--secondary" :href="href" rel="noopener">{{ block.props.link_label }}</a>
  </section>
</template>
