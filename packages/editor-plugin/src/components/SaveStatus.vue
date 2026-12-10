<script setup lang="ts">
import { computed } from "vue";
import type { SaveState } from "../autosave";

const props = defineProps<{ state: SaveState; error: string | null; savedAt: Date | null }>();
defineEmits<{ retry: [] }>();

const label = computed(() => {
  switch (props.state) {
    case "pending":
      return "Unsaved changes";
    case "saving":
      return "Saving…";
    case "error":
      return "Couldn't save";
    default:
      return props.savedAt ? `Saved ${props.savedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "All changes saved";
  }
});
</script>

<template>
  <div class="save-status row items-center no-wrap q-mr-sm" role="status" aria-live="polite">
    <q-spinner v-if="state === 'saving'" size="14px" class="q-mr-xs" />
    <q-icon v-else-if="state === 'pending'" name="edit_note" size="16px" color="grey-7" class="q-mr-xs" />
    <q-icon v-else-if="state === 'saved'" name="cloud_done" size="16px" color="positive" class="q-mr-xs" />
    <q-icon v-else-if="state === 'error'" name="cloud_off" size="16px" color="negative" class="q-mr-xs" />
    <!-- On phones the icon carries the state; the text stays for screen readers. -->
    <span class="text-caption save-status__label" :class="state === 'error' ? 'text-negative' : 'text-grey-8'">{{ label }}</span>
    <q-tooltip v-if="state === 'error' && error">{{ error }}</q-tooltip>
    <q-btn v-if="state === 'error'" flat dense no-caps size="sm" color="negative" label="Retry" class="q-ml-xs" @click="$emit('retry')" />
  </div>
</template>

<style scoped>
.save-status__label { white-space: nowrap; }
@media (max-width: 599px) {
  .save-status__label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
}
</style>
