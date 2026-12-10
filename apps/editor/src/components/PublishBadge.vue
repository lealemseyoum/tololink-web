<script setup lang="ts">
import type { PublishState } from "../hosts/local";

defineProps<{ state: PublishState }>();
</script>

<template>
  <span v-if="state === 'draft'" class="badge badge--draft">Draft</span>
  <span v-else-if="state === 'published'" class="badge badge--live">Published</span>
  <span v-else class="badge badge--changed">Unpublished changes</span>
</template>

<style scoped>
.badge { display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 600; white-space: nowrap; }
.badge--draft { background: #eef0f4; color: #3d4556; }
.badge--live { background: #e3f4e8; color: #17692e; }
.badge--changed { background: #fdf0c4; color: #6b4b00; }
</style>
