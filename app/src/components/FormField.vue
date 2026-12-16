<script setup lang="ts">
import { useId } from 'vue';

import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/**
 * A label, a control and its message. The control takes `id` from the slot props so the label is
 * associated with it; `error` is shown under it (and the control should set `aria-invalid`).
 */
defineProps<{ label?: string; error?: string; hint?: string; class?: string }>();
defineSlots<{ default(props: { id: string; invalid: boolean }): unknown }>();
const id = useId();
</script>

<template>
  <div :class="cn('grid gap-1.5', $props.class)">
    <Label v-if="label" :for="id">{{ label }}</Label>
    <slot :id="id" :invalid="!!error" />
    <p v-if="error" class="text-destructive text-xs" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="text-muted-foreground text-xs">{{ hint }}</p>
  </div>
</template>
