<script setup lang="ts">
import { textContrast, patternCss, MIN_CONTRAST } from "@tololink-pages/blocks";
import { BACKDROP_PATTERNS, MAX_IMAGE_OVERLAY, MIN_IMAGE_OVERLAY, type Backdrop, type Theme } from "@tololink-pages/core";
import { Image as ImageIcon } from "@lucide/vue";
import { computed, ref } from "vue";
import AssetField from "../schema-form/AssetField.vue";
import type { Field } from "../schema-form/fields";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import { Alert } from "../ui/alert";
import ChoiceTiles from "./ChoiceTiles.vue";

/**
 * "Background" in the Design tab: the flat colour (set under Colours), a gradient, or a picture
 * with the background colour laid over it. Choosing the flat colour removes the setting from the
 * document, so a page that looks the same is not "changed".
 */
const props = defineProps<{ theme: Theme; assets: Record<string, string>; upload: Uploader | null }>();
const emit = defineEmits<{ "update:backdrop": [value: Backdrop | undefined] }>();

type Kind = "colour" | "gradient" | "pattern" | "image";
const backdrop = computed(() => props.theme.backdrop);
/** "Picture" is chosen but nothing is uploaded yet: the document stays valid (flat colour) until then. */
const waitingForPicture = ref(false);
const kind = computed<Kind>(() => (waitingForPicture.value ? "image" : (backdrop.value?.kind ?? "colour")));
const gradient = computed(() => (backdrop.value?.kind === "gradient" ? backdrop.value : null));
const pattern = computed(() => (backdrop.value?.kind === "pattern" ? backdrop.value : null));
const image = computed(() => (backdrop.value?.kind === "image" ? backdrop.value : null));

const KINDS: { value: Kind; label: string }[] = [
  { value: "colour", label: "Colour" },
  { value: "gradient", label: "Gradient" },
  { value: "pattern", label: "Pattern" },
  { value: "image", label: "Picture" },
];

/** Light and dark pairs; the page's text colour adapts to them (see themeVars). */
const GRADIENTS: { name: string; from: string; to: string; angle: number }[] = [
  { name: "Mist", from: "#FFFFFF", to: "#DBEAFE", angle: 160 },
  { name: "Sand", from: "#FEF3C7", to: "#FED7AA", angle: 160 },
  { name: "Blush", from: "#FFF1F2", to: "#FBCFE8", angle: 160 },
  { name: "Meadow", from: "#ECFDF5", to: "#A7F3D0", angle: 160 },
  { name: "Forest", from: "#064E3B", to: "#0E7C66", angle: 160 },
  { name: "Ocean", from: "#0C4A6E", to: "#0E7490", angle: 160 },
  { name: "Dusk", from: "#1E1B4B", to: "#6D28D9", angle: 160 },
  { name: "Ember", from: "#7C2D12", to: "#B45309", angle: 160 },
];
const css = (g: { from: string; to: string; angle: number }) => `linear-gradient(${g.angle}deg, ${g.from}, ${g.to})`;
const isPreset = (g: (typeof GRADIENTS)[number]) => gradient.value?.from.toUpperCase() === g.from && gradient.value.to.toUpperCase() === g.to;

const PATTERN_NAMES: Record<(typeof BACKDROP_PATTERNS)[number], string> = { dots: "Dots", grid: "Grid", stripes: "Stripes", rings: "Rings", glow: "Glow" };
/** A pattern in the page's own colours, so the swatch shows what the page will get. */
function patternStyle(id: string): Record<string, string> {
  const p = patternCss(id);
  return {
    "--page-primary": props.theme.primary,
    "--page-text": props.theme.text,
    background: props.theme.background,
    backgroundImage: p?.image ?? "none",
    backgroundSize: p?.size ? `${Number.parseInt(p.size, 10) / 2}px` : "cover",
  };
}

const stopFields: Field[] = [
  { kind: "colour", key: "from", label: "From", required: true },
  { kind: "colour", key: "to", label: "To", required: true },
];

function choose(next: Kind): void {
  if (next === kind.value) return;
  waitingForPicture.value = next === "image";
  if (next === "gradient") emit("update:backdrop", { kind: "gradient", ...GRADIENTS[0]! } as Backdrop);
  else if (next === "pattern") emit("update:backdrop", { kind: "pattern", pattern: BACKDROP_PATTERNS[0] });
  else emit("update:backdrop", undefined);
}
function setGradient(patch: Partial<Omit<Extract<Backdrop, { kind: "gradient" }>, "kind">>): void {
  if (gradient.value) emit("update:backdrop", { ...gradient.value, ...patch });
}
function usePreset(g: (typeof GRADIENTS)[number]): void {
  emit("update:backdrop", { kind: "gradient", from: g.from, to: g.to, angle: g.angle });
}
function setPicture(assetId: string | null): void {
  if (!assetId) {
    waitingForPicture.value = true;
    emit("update:backdrop", undefined);
    return;
  }
  waitingForPicture.value = false;
  emit("update:backdrop", { kind: "image", image_asset_id: assetId, overlay: image.value?.overlay ?? 60 });
}
function setOverlay(value: number): void {
  if (image.value) emit("update:backdrop", { ...image.value, overlay: value });
}

/** A gradient so wide that no text colour reads on both ends. */
const tooWide = computed(() => gradient.value !== null && textContrast(props.theme) < MIN_CONTRAST);
</script>

<template>
  <div class="backdrop">
    <ChoiceTiles :model-value="kind" label="Style" :options="KINDS" @update:model-value="choose">
      <template #default="{ option }">
        <span v-if="option.value === 'colour'" class="swatch" :style="{ background: theme.background }" />
        <span v-else-if="option.value === 'gradient'" class="swatch" :style="{ background: css(gradient ?? GRADIENTS[0]!) }" />
        <span v-else-if="option.value === 'pattern'" class="swatch" :style="patternStyle(pattern?.pattern ?? 'dots')" />
        <span v-else class="swatch swatch--picture"><ImageIcon class="size-5" /></span>
      </template>
    </ChoiceTiles>

    <p v-if="kind === 'colour'" class="ed-muted mt-3 mb-0 text-xs">A single colour. Change it under Colours above.</p>

    <template v-else-if="kind === 'gradient' && gradient">
      <div class="gradients mt-3" role="group" aria-label="Gradient presets">
        <button
          v-for="g in GRADIENTS"
          :key="g.name"
          type="button"
          class="gradient ed-focus"
          :class="{ 'gradient--active': isPreset(g) }"
          :aria-pressed="isPreset(g)"
          :aria-label="g.name"
          @click="usePreset(g)"
        >
          <span class="gradient__swatch" :style="{ background: css(g) }" />
          <span class="gradient__name">{{ g.name }}</span>
        </button>
      </div>
      <SchemaForm :fields="stopFields" :model-value="gradient" :assets="assets" :upload="upload" @update:model-value="(v) => setGradient(v as { from: string; to: string })" />
      <label class="range mt-3">
        <span class="range__label">Direction <span class="ed-muted">{{ gradient.angle }}°</span></span>
        <input type="range" min="0" max="359" step="5" :value="gradient.angle" @input="(e) => setGradient({ angle: Number((e.target as HTMLInputElement).value) })" />
      </label>
      <Alert v-if="tooWide" class="mt-3" role="status">The two colours are too far apart in lightness for text to be easy to read on both. Choose colours closer together.</Alert>
    </template>

    <div v-else-if="kind === 'pattern' && pattern" class="gradients mt-3" role="group" aria-label="Pattern presets">
      <button
        v-for="id in BACKDROP_PATTERNS"
        :key="id"
        type="button"
        class="gradient ed-focus"
        :class="{ 'gradient--active': pattern.pattern === id }"
        :aria-pressed="pattern.pattern === id"
        :aria-label="PATTERN_NAMES[id]"
        @click="emit('update:backdrop', { kind: 'pattern', pattern: id })"
      >
        <span class="gradient__swatch" :style="patternStyle(id)" />
        <span class="gradient__name">{{ PATTERN_NAMES[id] }}</span>
      </button>
    </div>
    <p v-if="kind === 'pattern'" class="ed-muted mt-3 mb-0 text-xs">Drawn in your primary colour, so it follows the colours you pick.</p>

    <template v-else-if="kind === 'image'">
      <div class="mt-3">
        <AssetField label="Picture" :asset-id="image?.image_asset_id ?? null" :assets="assets" :upload="upload" @update:asset-id="setPicture" />
      </div>
      <label v-if="image" class="range mt-3">
        <span class="range__label">Cover <span class="ed-muted">{{ image.overlay }}%</span></span>
        <input type="range" :min="MIN_IMAGE_OVERLAY" :max="MAX_IMAGE_OVERLAY" step="5" :value="image.overlay" @input="(e) => setOverlay(Number((e.target as HTMLInputElement).value))" />
        <span class="ed-muted text-xs">The background colour laid over the picture. Raise it if the text is hard to read.</span>
      </label>
      <p v-else class="ed-muted mt-3 mb-0 text-xs">Upload a picture. A large, simple photo works best; it is cropped to fill the screen.</p>
    </template>
  </div>
</template>

<style scoped>
.swatch { display: block; width: 44px; height: 30px; border-radius: 6px; border: 1px solid #d5d9e3; }
.swatch--picture { display: grid; place-items: center; background: #eef0f4; color: #5b6478; }
.gradients { display: grid; grid-template-columns: repeat(auto-fill, minmax(64px, 1fr)); gap: 10px; }
.gradient { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; border-radius: 10px; }
.gradient__swatch { width: 44px; height: 44px; border-radius: 50%; border: 1px solid #d5d9e3; }
.gradient--active .gradient__swatch { box-shadow: 0 0 0 3px var(--ed-card), 0 0 0 5px var(--ed-primary); }
.gradient__name { font-size: 0.75rem; color: var(--ed-muted); }
.range { display: flex; flex-direction: column; gap: 4px; }
.range__label { font-size: 0.9rem; font-weight: 600; }
.range input[type="range"] { width: 100%; accent-color: var(--ed-primary); }
</style>
