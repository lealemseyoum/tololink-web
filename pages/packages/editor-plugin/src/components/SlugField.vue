<script setup lang="ts">
import { isValidSlug } from "@tololink-pages/core";
import { CircleCheck, Loader2 } from "@lucide/vue";
import { onBeforeUnmount, ref, watch } from "vue";
import { usePages } from "../config";
import { Input } from "../ui/input";
import FieldBox from "./FieldBox.vue";

/**
 * The page's address: `<base_url>` followed by an editable slug. Checks the format here and
 * asks the host whether it is free (debounced). `valid` is true only when the host said yes
 * for the current value.
 */
const props = defineProps<{ baseUrl: string; pageId?: string; disable?: boolean }>();
const slug = defineModel<string>({ required: true });
const valid = defineModel<boolean>("valid", { default: false });
const { host } = usePages();

const status = ref<"idle" | "checking" | "free" | "taken" | "invalid" | "error">("idle");
const reason = ref("");
let timer: ReturnType<typeof setTimeout> | null = null;
let seq = 0;

async function check(value: string): Promise<void> {
  const mine = ++seq;
  try {
    const result = await host.checkSlug(value, props.pageId);
    if (mine !== seq) return;
    status.value = result.available ? "free" : "taken";
    reason.value = result.available ? "" : result.reason;
    valid.value = result.available;
  } catch (err) {
    if (mine !== seq) return;
    status.value = "error";
    reason.value = err instanceof Error ? err.message : String(err);
    valid.value = false;
  }
}

watch(
  slug,
  (value) => {
    if (timer) clearTimeout(timer);
    valid.value = false;
    seq++;
    if (!value) {
      status.value = "idle";
      return;
    }
    if (!isValidSlug(value)) {
      status.value = "invalid";
      reason.value = "Use 3 to 64 lowercase letters, digits, - or _, starting and ending with a letter or digit.";
      return;
    }
    status.value = "checking";
    timer = setTimeout(() => void check(value), 300);
  },
  { immediate: true },
);
onBeforeUnmount(() => timer && clearTimeout(timer));

function onInput(value: string | number | null): void {
  slug.value = String(value ?? "").toLowerCase().replace(/\s+/g, "-");
}

const showError = () => status.value === "taken" || status.value === "invalid" || status.value === "error";
</script>

<template>
  <FieldBox label="Page address" :error="showError() ? reason : undefined">
    <template #default="{ id }">
      <div class="flex items-center rounded-md border border-input shadow-xs focus-within:ring-3 focus-within:ring-ring/50" :class="{ 'border-destructive': showError(), 'opacity-50': disable }">
        <span class="ed-muted max-w-[55%] shrink-0 truncate pl-3 text-sm">{{ baseUrl }}</span>
        <Input
          :id="id"
          :model-value="slug"
          class="min-w-0 flex-1 border-0 bg-transparent pl-0 shadow-none focus-visible:ring-0"
          :maxlength="64"
          :disabled="disable"
          :aria-invalid="showError()"
          autocapitalize="off"
          autocomplete="off"
          spellcheck="false"
          @update:model-value="onInput"
        />
        <Loader2 v-if="status === 'checking'" class="mr-3 size-[18px] animate-spin" />
        <CircleCheck v-else-if="status === 'free'" class="mr-3 size-[18px] text-emerald-600" aria-label="Available" />
      </div>
    </template>
    <template #hint>
      <span v-if="status === 'free'">This address is free.</span>
      <span v-else>Where people will find the page once you publish it.</span>
    </template>
  </FieldBox>
</template>
