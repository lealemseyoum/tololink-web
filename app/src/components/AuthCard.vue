<script setup lang="ts">
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

defineProps<{ title: string }>();
</script>

<template>
  <Card class="w-full max-w-sm gap-4 py-5 shadow-none">
    <CardHeader class="px-5">
      <CardTitle class="text-xl">{{ title }}</CardTitle>
    </CardHeader>
    <CardContent class="grid gap-4 px-5"><slot /></CardContent>
    <CardContent v-if="$slots.footer" class="px-5 text-center text-sm">
      <slot name="footer" />
    </CardContent>
  </Card>
</template>
