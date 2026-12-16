<script setup lang="ts">
import { CloudCheck, CloudOff, Loader2, NotebookPen } from "@lucide/vue";
import { computed } from "vue";
import { Button } from "../ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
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
  <TooltipProvider>
    <Tooltip :disabled="!(state === 'error' && error)">
      <TooltipTrigger as-child>
        <div class="save-status mr-2 flex flex-nowrap items-center gap-1" role="status" aria-live="polite">
          <Loader2 v-if="state === 'saving'" class="size-3.5 animate-spin" />
          <NotebookPen v-else-if="state === 'pending'" class="size-4 text-muted-foreground" />
          <CloudCheck v-else-if="state === 'saved'" class="size-4 text-emerald-600" />
          <CloudOff v-else-if="state === 'error'" class="size-4 text-destructive" />
          <!-- On phones the icon carries the state; the text stays for screen readers. -->
          <span class="save-status__label text-xs" :class="state === 'error' ? 'text-destructive' : 'text-muted-foreground'">{{ label }}</span>
          <Button v-if="state === 'error'" variant="ghost" size="xs" class="text-destructive" @click="$emit('retry')">Retry</Button>
        </div>
      </TooltipTrigger>
      <TooltipContent class="tlp-root">{{ error }}</TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>

<style scoped>
.save-status__label { white-space: nowrap; }
@media (max-width: 599px) {
  .save-status__label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); }
}
</style>
