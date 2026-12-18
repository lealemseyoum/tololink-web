<template>
  <div class="mb-4 flex flex-wrap items-center gap-2" data-test="page-header">
    <div class="min-w-0 flex-1">
      <h1 class="text-2xl font-medium">{{ title }}</h1>
      <p v-if="subtitle" class="text-muted-foreground text-sm">{{ subtitle }}</p>
    </div>
    <slot name="actions" />
  </div>
</template>

<script setup lang="ts">
/**
 * The top of every product screen (Links, QR Codes, Campaigns; Pages draws the same in its own
 * package): a title, an optional one-line subtitle, and the actions on the right.
 *
 * The pattern each product screen follows, so moving between them feels the same:
 *   1. this header, inside a full-width `p-4` page (no centered column);
 *   2. nothing created yet: `EmptyLanding` (banner with the art, then "start" cards);
 *   3. otherwise: filters, then the list in a `Card`.
 */
defineProps<{ title: string; subtitle?: string }>();
</script>
