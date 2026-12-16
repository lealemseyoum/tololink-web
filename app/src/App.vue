<script setup lang="ts">
import AppDialogHost from '@/components/AppDialogHost.vue';
import { Toaster } from '@/components/ui/sonner';
</script>

<template>
  <router-view />
  <AppDialogHost />
  <Toaster position="bottom-left" />
</template>
