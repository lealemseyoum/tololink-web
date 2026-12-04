<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    @update:model-value="(v) => emit('update:modelValue', v)"
  >
    <q-card style="width: 440px; max-width: 92vw" data-test="recovery-codes">
      <q-card-section>
        <div class="text-h6">Save your recovery codes</div>
        <div class="text-grey-8">
          If you lose your phone, each code signs you in once. This is the only time they are shown:
          keep them somewhere safe, such as a password manager.
        </div>
      </q-card-section>
      <q-card-section>
        <div class="codes text-mono">
          <div v-for="code in codes" :key="code" data-test="recovery-code">{{ code }}</div>
        </div>
      </q-card-section>
      <q-card-actions align="right">
        <q-btn flat no-caps icon="content_copy" label="Copy" @click="copy" />
        <q-btn flat no-caps icon="download" label="Download" @click="download" />
        <q-btn
          color="primary"
          unelevated
          no-caps
          label="I've saved them"
          data-test="codes-saved"
          @click="emit('update:modelValue', false)"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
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

<style scoped>
.codes {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px 24px;
  font-size: 1.05rem;
}
</style>
