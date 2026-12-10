<script setup lang="ts">
import { ref } from "vue";
import type { Uploader } from "./SchemaForm.vue";

const props = defineProps<{ label: string; assetId: string | null; assets: Record<string, string>; upload: Uploader | null }>();
const emit = defineEmits<{ "update:assetId": [value: string | null] }>();

const busy = ref(false);
const error = ref<string | null>(null);
const input = ref<HTMLInputElement | null>(null);

async function onFile(event: Event): Promise<void> {
  const file = (event.target as HTMLInputElement).files?.[0];
  if (!file || !props.upload) return;
  busy.value = true;
  error.value = null;
  try {
    const result = await props.upload(file);
    emit("update:assetId", result.asset_id);
  } catch (err) {
    error.value = err instanceof Error ? err.message : String(err);
  } finally {
    busy.value = false;
    if (input.value) input.value.value = "";
  }
}
</script>

<template>
  <div class="asset-field">
    <div class="text-caption">{{ label }}</div>
    <div class="row items-center q-gutter-sm">
      <img v-if="assetId && assets[assetId]" :src="assets[assetId]" alt="" class="asset-field__thumb" />
      <q-btn
        v-if="upload"
        outline
        dense
        :loading="busy"
        :icon="assetId ? 'swap_horiz' : 'upload'"
        :label="assetId ? 'Replace' : 'Upload'"
        @click="input?.click()"
      />
      <q-btn v-if="assetId" flat dense icon="close" label="Remove" @click="emit('update:assetId', null)" />
      <span v-if="!upload" class="text-caption text-grey-7">Image upload isn't available here.</span>
      <input ref="input" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onFile" />
    </div>
    <div v-if="error" class="text-negative text-caption">{{ error }}</div>
  </div>
</template>

<style scoped>
.asset-field__thumb { width: 48px; height: 48px; object-fit: cover; border-radius: 6px; }
</style>
