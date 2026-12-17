<script setup lang="ts">
import AppDialogHost from '@/components/AppDialogHost.vue';
import { Toaster } from '@/components/ui/sonner';
import { limitPrompt } from '@/features/billing/limitPrompt';
import UpgradePromptDialog from '@/features/billing/components/UpgradePromptDialog.vue';
</script>

<template>
  <router-view />
  <AppDialogHost />
  <UpgradePromptDialog v-if="limitPrompt.mounted" />
  <Toaster position="bottom-left" />
</template>
