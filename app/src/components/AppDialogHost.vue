<script setup lang="ts">
import { computed } from 'vue';

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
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
  <AlertDialog :open="!!d" @update:open="(v) => !v && close(false)">
    <AlertDialogContent v-if="d" data-test="app-dialog">
      <form @submit.prevent="valid && close(true)">
        <AlertDialogHeader>
          <AlertDialogTitle>{{ d.title }}</AlertDialogTitle>
          <AlertDialogDescription v-if="d.message">{{ d.message }}</AlertDialogDescription>
        </AlertDialogHeader>
        <Input
          v-if="d.prompt"
          v-model="d.value"
          :type="d.prompt.type ?? 'text'"
          class="mt-4"
          autofocus
        />
        <AlertDialogFooter class="mt-4">
          <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
          <Button
            type="submit"
            :variant="d.ok?.destructive ? 'destructive' : 'default'"
            :disabled="!valid"
          >
            {{ d.ok?.label ?? 'OK' }}
          </Button>
        </AlertDialogFooter>
      </form>
    </AlertDialogContent>
  </AlertDialog>
</template>
