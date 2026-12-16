<script setup lang="ts">
import { computed } from 'vue';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { dialogState } from '@/lib/dialogs';

const d = computed(() => dialogState.current);
const valid = computed(() => {
  const c = d.value;
  if (!c?.prompt) return true;
  return c.prompt.isValid ? c.prompt.isValid(c.value) : true;
});

function close(ok: boolean) {
  d.value?.resolve(ok);
}
</script>

<template>
  <Dialog :open="!!d" @update:open="(v) => !v && close(false)">
    <DialogContent v-if="d" :show-close-button="false" data-test="app-dialog">
      <form class="grid gap-4" @submit.prevent="valid && close(true)">
        <DialogHeader>
          <DialogTitle>{{ d.title }}</DialogTitle>
          <DialogDescription v-if="d.message">{{ d.message }}</DialogDescription>
          <DialogDescription v-else class="sr-only">{{ d.title }}</DialogDescription>
        </DialogHeader>
        <Input
          v-if="d.prompt"
          v-model="d.value"
          :type="d.prompt.type ?? 'text'"
          :aria-label="d.prompt.label ?? d.title"
          autofocus
        />
        <DialogFooter>
          <Button type="button" variant="ghost" @click="close(false)">Cancel</Button>
          <Button
            type="submit"
            :variant="d.ok?.destructive ? 'destructive' : 'default'"
            :disabled="!valid"
          >
            {{ d.ok?.label ?? 'OK' }}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>
