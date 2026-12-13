<template>
  <div class="text-center text-caption text-grey-7 q-mt-lg" data-test="end-of-list">
    You've reached the end of your {{ what }}.
  </div>
</template>

<script setup lang="ts">
defineProps<{ what: string }>();
</script>
