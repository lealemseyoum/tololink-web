<script setup lang="ts">
import { isValidSlug } from "@tololink-pages/core";
import { onBeforeUnmount, ref, watch } from "vue";
import { usePages } from "../config";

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
</script>

<template>
  <q-input
    :model-value="slug"
    outlined
    label="Page address"
    :prefix="baseUrl"
    :maxlength="64"
    :disable="disable"
    :error="status === 'taken' || status === 'invalid' || status === 'error'"
    :error-message="reason"
    autocapitalize="off"
    autocomplete="off"
    spellcheck="false"
    @update:model-value="onInput"
  >
    <template #append>
      <q-spinner v-if="status === 'checking'" size="18px" />
      <q-icon v-else-if="status === 'free'" name="check_circle" color="positive" aria-label="Available" />
    </template>
    <template #hint>
      <span v-if="status === 'free'">This address is free.</span>
      <span v-else>Where people will find the page once you publish it.</span>
    </template>
  </q-input>
</template>
