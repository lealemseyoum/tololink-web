<script setup lang="ts">
import { computed } from "vue";
import { buttonHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface ButtonProps {
  label: string;
  url: string;
}

const props = defineProps<{ block: Block<ButtonProps> }>();
const env = useBlockEnv();
const href = computed(() => buttonHref(env, props.block.id, props.block.props.url));
</script>

<template>
  <a class="tp-button" :href="href" rel="noopener">{{ block.props.label }}</a>
</template>
