<script setup lang="ts">
import type { Block } from "../../types";

defineProps<{ block: Block<{ label: string }> }>();
</script>

<template>
  <!-- contact.vcf is written next to index.html at publish (core's buildVCard). -->
  <a class="tp-button tp-button--primary" href="contact.vcf" download data-track="save_contact" :data-key="block.id">
    {{ block.props.label }}
  </a>
</template>
