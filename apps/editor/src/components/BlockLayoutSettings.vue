<script setup lang="ts">
import type { Block } from "@tololink-pages/core";
import { computed } from "vue";
import { labelFor, optionLabel } from "../schema-form/fields";
import type { EditorStore } from "../store";

/**
 * A block's presets: style choices that apply everywhere, and "wider screens" overrides that
 * apply to tablets and desktops only. Both come from the block definition's allowed values,
 * so users never see breakpoints or CSS.
 */
const props = defineProps<{
  store: EditorStore;
  block: Block;
  styleOptions: Record<string, readonly string[]>;
  wideOptions: Record<string, readonly string[]>;
}>();

const DEFAULT = "__default";

const styleKeys = computed(() => Object.keys(props.styleOptions));
const wideKeys = computed(() => Object.keys(props.wideOptions));

function options(key: string, values: readonly string[], defaultLabel: string) {
  return [{ label: defaultLabel, value: DEFAULT }, ...values.map((v) => ({ label: wideLabel(key, v), value: v }))];
}

function wideLabel(key: string, value: string): string {
  if (key === "columns") return `${value} column${value === "1" ? "" : "s"}`;
  const labels: Record<string, string> = { stacked: "Stacked", side_by_side: "Side by side", image_start: "Image on the left", image_end: "Image on the right", start: "Left", center: "Centred" };
  return labels[value] ?? optionLabel(key, value);
}

function setStyle(key: string, value: string): void {
  const style = { ...(props.block.style ?? {}) };
  if (value === DEFAULT) delete style[key];
  else style[key] = value;
  props.store.updateBlock(props.block.id, { style });
}

function setWide(key: string, value: string): void {
  const wide = { ...(props.block.responsive?.wide ?? {}) };
  if (value === DEFAULT) delete wide[key];
  else wide[key] = value;
  props.store.updateBlock(props.block.id, { responsive: { ...props.block.responsive, wide } });
}
</script>

<template>
  <div v-if="styleKeys.length || wideKeys.length" class="q-mt-lg column q-gutter-sm">
    <template v-if="styleKeys.length">
      <div class="text-subtitle2">Appearance <span class="text-caption text-grey-7">(all screens)</span></div>
      <q-select
        v-for="key in styleKeys"
        :key="`style-${key}`"
        :model-value="block.style?.[key] ?? DEFAULT"
        :options="options(key, styleOptions[key]!, 'Default')"
        :label="labelFor(key)"
        emit-value
        map-options
        dense
        outlined
        @update:model-value="(v) => setStyle(key, v)"
      />
    </template>
    <template v-if="wideKeys.length">
      <div class="text-subtitle2 q-mt-md">
        Wider screens <span class="text-caption text-grey-7">(tablets and desktops; phones keep the simple layout)</span>
      </div>
      <q-select
        v-for="key in wideKeys"
        :key="`wide-${key}`"
        :model-value="String(block.responsive?.wide?.[key] ?? DEFAULT)"
        :options="options(key, wideOptions[key]!, 'Automatic')"
        :label="labelFor(key)"
        emit-value
        map-options
        dense
        outlined
        @update:model-value="(v) => setWide(key, v)"
      />
    </template>
  </div>
</template>
