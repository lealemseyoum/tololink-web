<script setup lang="ts">
import { useBlockEnv } from "../../context";
import type { Block } from "../../types";

defineProps<{ block: Block<{ label: string }> }>();
const env = useBlockEnv();
const vcfHref = `${env.url.replace(/\/+$/, "")}/contact.vcf`;
</script>

<template>
  <!-- contact.vcf is written next to index.html at publish (core's buildVCard). The link is
       absolute because the page itself is served without a trailing slash (/p/<slug>). -->
  <a class="tp-button tp-button--primary" :href="vcfHref" download data-track="save_contact" :data-key="block.id">
    {{ block.props.label }}
  </a>
</template>
