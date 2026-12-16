<template>
  <div
    class="flex items-center justify-center"
    :style="{ width: `${size}px`, height: `${size}px` }"
  >
    <img
      v-if="url"
      :src="url"
      :alt="alt"
      :width="size"
      :height="size"
      class="[image-rendering:pixelated]"
      data-test="qr-img"
    />
    <ImageOff v-else-if="isError" class="text-muted-foreground size-12" />
    <Skeleton v-else class="rounded-none" :style="{ width: `${size}px`, height: `${size}px` }" />
  </div>
</template>

<script setup lang="ts">
import { ImageOff } from '@lucide/vue';

import { Skeleton } from '@/components/ui/skeleton';
import { computed } from 'vue';

import type { Qr } from '@/api/types';

import { useQrImageUrl } from '../queries';

const props = withDefaults(defineProps<{ qr: Qr; size?: number }>(), { size: 160 });
const { url, isError } = useQrImageUrl(() => props.qr);
const alt = computed(() => `QR code${props.qr.title ? `: ${props.qr.title}` : ''}`);
</script>
