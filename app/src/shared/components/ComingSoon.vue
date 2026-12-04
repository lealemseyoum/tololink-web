<template>
  <q-page padding>
    <div class="text-h5 q-mb-md">{{ title }}</div>
    <q-banner rounded class="bg-grey-2">
      <template #avatar><q-icon name="construction" color="grey-7" /></template>
      This part of the dashboard is being built.
    </q-banner>
  </q-page>
</template>

<script setup lang="ts">
defineProps<{ title: string }>();
</script>
