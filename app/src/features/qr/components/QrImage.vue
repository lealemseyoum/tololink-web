<template>
  <div class="qr-image flex flex-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <img v-if="url" :src="url" :alt="alt" :width="size" :height="size" data-test="qr-img" />
    <q-icon v-else-if="isError" name="broken_image" size="48px" color="grey-5" />
    <q-skeleton v-else :width="`${size}px`" :height="`${size}px`" square />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import type { Qr } from '@/api/types';

import { useQrImageUrl } from '../queries';

const props = withDefaults(defineProps<{ qr: Qr; size?: number }>(), { size: 160 });
const { url, isError } = useQrImageUrl(() => props.qr);
const alt = computed(() => `QR code${props.qr.title ? `: ${props.qr.title}` : ''}`);
</script>

<style scoped>
.qr-image img {
  image-rendering: pixelated;
}
</style>
