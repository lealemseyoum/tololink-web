<script setup lang="ts">
import { getCatalog, type Backdrop, type Layout, type Theme } from "@tololink-pages/core";
import { computed } from "vue";
import { fieldsFor, type JsonSchema } from "../schema-form/fields";
import SchemaForm, { type Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";
import BackdropPanel from "./BackdropPanel.vue";
import ChoiceTiles from "./ChoiceTiles.vue";

/**
 * The Design tab: how the whole page looks. Blocks hold content; everything here applies to
 * every block at once (theme, colours, font, button style, page width and spacing).
 */
const props = defineProps<{ store: EditorStore; assets: Record<string, string>; upload: Uploader | null }>();

const catalog = getCatalog();
const presets = catalog.theme_presets;
const theme = computed(() => props.store.doc.value.theme);
const layout = computed(() => props.store.doc.value.layout);

const colourFields = fieldsFor(catalog.page_schemas.theme as JsonSchema).filter((f) => ["appearance", "primary", "background", "text"].includes(f.key));

function setTheme(patch: Partial<Theme>): void {
  props.store.updatePage({ theme: { ...theme.value, ...patch } });
}
/** Sets the gradient or picture behind the page; undefined removes the key, back to the flat colour. */
function setBackdrop(backdrop: Backdrop | undefined): void {
  const next = { ...theme.value };
  if (backdrop) next.backdrop = backdrop;
  else delete next.backdrop;
  props.store.updatePage({ theme: next });
}
function setLayout(patch: Partial<Layout>): void {
  props.store.updatePage({ layout: { ...layout.value, ...patch } });
}

function applyPreset(preset: (typeof presets)[number]): void {
  const { appearance, primary, background, text } = preset;
  // A preset is a whole palette: it also puts the page back on its flat background colour.
  const next = { ...theme.value, appearance, primary, background, text };
  delete next.backdrop;
  props.store.updatePage({ theme: next });
}
const isActive = (p: (typeof presets)[number]) => theme.value.primary === p.primary && theme.value.background === p.background && theme.value.text === p.text;

const FONTS: { value: Theme["font"]; label: string; family: string }[] = [
  { value: "noto_sans", label: "Sans", family: '"TP Sans", system-ui, sans-serif' },
  { value: "noto_serif", label: "Serif", family: '"TP Serif", Georgia, serif' },
  { value: "system", label: "System", family: "system-ui, sans-serif" },
];
const BUTTONS: { value: Theme["button"]; label: string }[] = [
  { value: "filled", label: "Filled" },
  { value: "outline", label: "Outline" },
  { value: "soft", label: "Soft" },
  { value: "shadow", label: "Shadow" },
];
const RADII: { value: Theme["radius"]; label: string; css: string }[] = [
  { value: "square", label: "Square", css: "0" },
  { value: "soft", label: "Slightly round", css: "4px" },
  { value: "rounded", label: "Rounded", css: "8px" },
  { value: "pill", label: "Pill", css: "999px" },
];
const WIDTHS: { value: Layout["width"]; label: string; bar: number }[] = [
  { value: "narrow", label: "Narrow", bar: 40 },
  { value: "medium", label: "Medium", bar: 60 },
  { value: "wide", label: "Wide", bar: 80 },
];
const SPACINGS: { value: Layout["spacing"]; label: string; gap: number }[] = [
  { value: "compact", label: "Compact", gap: 2 },
  { value: "normal", label: "Normal", gap: 5 },
  { value: "relaxed", label: "Relaxed", gap: 8 },
];

const radius = computed(() => RADII.find((r) => r.value === theme.value.radius)?.css ?? "8px");
function buttonStyle(kind: Theme["button"]): Record<string, string> {
  const p = theme.value.primary;
  const base = { borderRadius: radius.value, border: `2px solid ${p}`, width: "64px", height: "22px" };
  if (kind === "filled") return { ...base, background: p };
  if (kind === "outline") return { ...base, background: "transparent" };
  if (kind === "soft") return { ...base, background: `${p}33`, borderColor: "transparent" };
  return { ...base, background: p, boxShadow: "3px 3px 0 #1d2433" };
}
</script>

<template>
  <div class="design">
    <section class="ed-card p-4" aria-labelledby="design-theme">
      <h2 id="design-theme" class="ed-section-title">Theme</h2>
      <div class="presets" role="group" aria-label="Colour presets">
        <button
          v-for="p in presets"
          :key="p.id"
          type="button"
          class="preset ed-focus"
          :class="{ 'preset--active': isActive(p) }"
          :aria-pressed="isActive(p)"
          :aria-label="p.name"
          @click="applyPreset(p)"
        >
          <span class="preset__swatch" :style="{ background: `linear-gradient(135deg, ${p.background} 0 50%, ${p.primary} 50% 100%)` }" />
          <span class="preset__name">{{ p.name }}</span>
        </button>
      </div>
    </section>

    <section class="ed-card p-4" aria-labelledby="design-colours">
      <h2 id="design-colours" class="ed-section-title">Colours</h2>
      <SchemaForm :fields="colourFields" :model-value="theme" :assets="assets" :upload="upload" @update:model-value="(v) => setTheme(v as Partial<Theme>)" />
    </section>

    <section class="ed-card p-4" aria-labelledby="design-background">
      <h2 id="design-background" class="ed-section-title">Background</h2>
      <BackdropPanel :theme="theme" :assets="assets" :upload="upload" @update:backdrop="setBackdrop" />
    </section>

    <section class="ed-card p-4" aria-labelledby="design-text">
      <h2 id="design-text" class="ed-section-title">Text</h2>
      <ChoiceTiles :model-value="theme.font" label="Font" :options="FONTS" @update:model-value="(v) => setTheme({ font: v })">
        <template #default="{ option }">
          <span class="font-sample" :style="{ fontFamily: FONTS.find((f) => f.value === option.value)!.family }">Aa ሀ</span>
        </template>
      </ChoiceTiles>
    </section>

    <section class="ed-card p-4" aria-labelledby="design-buttons">
      <h2 id="design-buttons" class="ed-section-title">Buttons</h2>
      <ChoiceTiles :model-value="theme.button" label="Style" :options="BUTTONS" @update:model-value="(v) => setTheme({ button: v })">
        <template #default="{ option }"><span :style="buttonStyle(option.value)" /></template>
      </ChoiceTiles>
      <ChoiceTiles :model-value="theme.radius" label="Corners" :options="RADII" @update:model-value="(v) => setTheme({ radius: v })">
        <template #default="{ option }">
          <span class="corner" :style="{ borderRadius: RADII.find((r) => r.value === option.value)!.css, borderColor: theme.primary }" />
        </template>
      </ChoiceTiles>
    </section>

    <section class="ed-card p-4" aria-labelledby="design-layout">
      <h2 id="design-layout" class="ed-section-title">Layout</h2>
      <p class="ed-muted mb-0 text-xs">Page width matters on tablets and computers; phones always use the full screen.</p>
      <ChoiceTiles :model-value="layout.width" label="Page width" :options="WIDTHS" @update:model-value="(v) => setLayout({ width: v })">
        <template #default="{ option }">
          <span class="width-sample"><span :style="{ width: `${WIDTHS.find((w) => w.value === option.value)!.bar}%` }" /></span>
        </template>
      </ChoiceTiles>
      <ChoiceTiles :model-value="layout.spacing" label="Space between blocks" :options="SPACINGS" @update:model-value="(v) => setLayout({ spacing: v })">
        <template #default="{ option }">
          <span class="spacing-sample" :style="{ gap: `${SPACINGS.find((s) => s.value === option.value)!.gap}px` }"><span /><span /><span /></span>
        </template>
      </ChoiceTiles>
    </section>
  </div>
</template>

<style scoped>
.design { display: flex; flex-direction: column; gap: 16px; }
.presets { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 12px; }
.preset { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 4px; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; border-radius: 10px; }
.preset__swatch { width: 44px; height: 44px; border-radius: 50%; border: 1px solid #d5d9e3; }
.preset--active .preset__swatch { box-shadow: 0 0 0 3px var(--ed-card), 0 0 0 5px var(--ed-primary); }
.preset__name { font-size: 0.75rem; color: var(--ed-muted); }
.font-sample { font-size: 1.4rem; }
.corner { width: 36px; height: 26px; border: 2px solid; border-right: 0; border-bottom: 0; }
.width-sample { display: flex; justify-content: center; width: 64px; height: 30px; border: 1px solid #c8cedb; border-radius: 4px; padding: 4px; }
.width-sample span { background: #9aa9e6; border-radius: 2px; }
.spacing-sample { display: flex; flex-direction: column; width: 48px; }
.spacing-sample span { height: 6px; border-radius: 2px; background: #9aa9e6; }
</style>
