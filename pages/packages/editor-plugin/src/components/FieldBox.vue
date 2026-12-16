<script setup lang="ts">
import { useId } from "vue";
import { Label } from "../ui/label";

/** A label above a control, with an optional hint and error under it. The control gets `id`. */
defineProps<{ label?: string; hint?: string; error?: string }>();
const id = useId();
</script>

<template>
  <div class="grid gap-1.5">
    <Label v-if="label" :for="id">{{ label }}</Label>
    <slot :id="id" :invalid="Boolean(error)" />
    <p v-if="error" class="text-destructive text-xs" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="ed-muted text-xs"><slot name="hint">{{ hint }}</slot></p>
  </div>
</template>
