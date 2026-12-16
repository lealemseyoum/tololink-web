<template>
  <Dialog :open="modelValue" @update:open="(v) => emit('update:modelValue', v)">
    <DialogContent
      class="sm:max-w-110"
      :show-close-button="false"
      data-test="recovery-codes"
      @interact-outside.prevent
      @escape-key-down.prevent
    >
      <DialogHeader>
        <DialogTitle>Save your recovery codes</DialogTitle>
        <DialogDescription>
          If you lose your phone, each code signs you in once. This is the only time they are shown:
          keep them somewhere safe, such as a password manager.
        </DialogDescription>
      </DialogHeader>
      <div class="text-mono grid grid-cols-2 gap-x-6 gap-y-1.5 text-base">
        <div v-for="code in codes" :key="code" data-test="recovery-code">{{ code }}</div>
      </div>
      <DialogFooter>
        <Button variant="ghost" @click="copy"><Copy /> Copy</Button>
        <Button variant="ghost" @click="download"><Download /> Download</Button>
        <Button data-test="codes-saved" @click="emit('update:modelValue', false)">
          I've saved them
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Copy, Download } from '@lucide/vue';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { copyText } from '@/shared/clipboard';
import { saveBlob } from '@/shared/saveBlob';

const props = defineProps<{ modelValue: boolean; codes: string[] }>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();

function copy() {
  void copyText(props.codes.join('\n'), 'Codes copied');
}

function download() {
  const text = `ToloLink recovery codes\n\n${props.codes.join('\n')}\n`;
  saveBlob(new Blob([text], { type: 'text/plain' }), 'tololink-recovery-codes.txt');
}
</script>
