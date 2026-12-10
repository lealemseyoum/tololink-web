<script setup lang="ts">
import { whatsappUrl, type WhatsAppButtonProps } from "@tololink-pages/core";
import type { Block } from "../../types";
import MessagingButton from "../_shared/MessagingButton.vue";

const props = defineProps<{ block: Block<WhatsAppButtonProps & { label: string }> }>();
const url = (pageUrl?: string) => whatsappUrl(props.block.props, pageUrl);
</script>

<template>
  <MessagingButton :block="block" app="whatsapp" :url="url" />
</template>
