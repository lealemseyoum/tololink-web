<template>
  <Dialog :open="modelValue" @update:open="emit('update:modelValue', $event)">
    <DialogContent class="sm:max-w-140" data-test="create-new-dialog">
      <DialogHeader>
        <DialogTitle>What do you want to create?</DialogTitle>
        <DialogDescription class="sr-only">Choose what to create.</DialogDescription>
      </DialogHeader>
      <div class="grid gap-3 sm:grid-cols-2">
        <button
          v-for="choice in CREATE_CHOICES"
          :key="choice.kind"
          type="button"
          class="hover:border-primary focus-visible:border-primary flex items-center gap-2 rounded-lg border p-4 text-left outline-none"
          :data-test="`create-${choice.kind}-choice`"
          @click="emit('choose', choice.kind)"
        >
          <component :is="icons[choice.kind]" class="text-primary size-5" />
          <span class="flex-1">{{ choice.label }}</span>
          <kbd class="text-muted-foreground rounded border px-1.5 text-xs">{{
            choice.key.toUpperCase()
          }}</kbd>
        </button>
      </div>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Globe, Link as LinkIcon, QrCode } from '@lucide/vue';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { CREATE_CHOICES, type CreateKind } from './createNew';

defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; choose: [CreateKind] }>();
const icons = { link: LinkIcon, qr: QrCode, page: Globe };
</script>
