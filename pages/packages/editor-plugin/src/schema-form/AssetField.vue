<script setup lang="ts">
import { ArrowLeftRight, Loader2, Upload, X } from "@lucide/vue";
import { ref } from "vue";
import { Button } from "../ui/button";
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
    <div class="text-xs">{{ label }}</div>
    <div class="mt-1 flex items-center gap-2">
      <img v-if="assetId && assets[assetId]" :src="assets[assetId]" alt="" class="asset-field__thumb" />
      <Button v-if="upload" variant="outline" size="sm" :disabled="busy" @click="input?.click()">
        <Loader2 v-if="busy" class="animate-spin" /><ArrowLeftRight v-else-if="assetId" /><Upload v-else />{{ assetId ? "Replace" : "Upload" }}
      </Button>
      <Button v-if="assetId" variant="ghost" size="sm" @click="emit('update:assetId', null)"><X />Remove</Button>
      <span v-if="!upload" class="text-xs text-muted-foreground">Image upload isn't available here.</span>
      <input ref="input" type="file" accept="image/jpeg,image/png,image/webp" hidden @change="onFile" />
    </div>
    <div v-if="error" class="text-xs text-destructive">{{ error }}</div>
  </div>
</template>

<style scoped>
.asset-field__thumb { width: 48px; height: 48px; object-fit: cover; border-radius: 6px; }
</style>
