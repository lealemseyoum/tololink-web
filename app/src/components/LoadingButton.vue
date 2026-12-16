<script setup lang="ts">
import { Loader2 } from '@lucide/vue';

import { Button } from '@/components/ui/button';

/** A Button that shows a spinner and ignores clicks while `loading`. */
defineProps<{ loading?: boolean; disabled?: boolean }>();
</script>

<template>
  <Button :disabled="disabled || loading" :aria-busy="loading || undefined">
    <Loader2 v-if="loading" class="animate-spin" />
    <slot />
  </Button>
</template>
