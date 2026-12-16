<template>
  <div class="text-muted-foreground mt-6 text-center text-xs" data-test="end-of-list">
    You've reached the end of your {{ what }}.
  </div>
</template>

<script setup lang="ts">
defineProps<{ what: string }>();
</script>
