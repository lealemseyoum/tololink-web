<script setup lang="ts">
import { telegramUrl, type TelegramButtonProps } from "@tololink-pages/core";
import type { Block } from "../../types";
import MessagingButton from "../_shared/MessagingButton.vue";

const props = defineProps<{ block: Block<TelegramButtonProps & { label: string }> }>();
const url = (pageUrl?: string) => telegramUrl(props.block.props, pageUrl);
</script>

<template>
  <MessagingButton :block="block" app="telegram" :url="url" />
</template>
