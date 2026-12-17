<script setup lang="ts">
import { computed, provide } from "vue";
import { blockEnvKey, headingLevels, priorityImageBlock, type RenderMode } from "./context";
import { resolveBlock } from "./registry";
import { PAGE_WIDTHS, themeVars } from "./theme";
import type { PageDocument, RenderContext } from "./types";
import UnknownBlock from "./UnknownBlock.vue";

const props = defineProps<{ doc: PageDocument; context: RenderContext; mode: RenderMode }>();

const visible = computed(() => props.doc.blocks.filter((block) => block.visible));

const levels = computed(() => headingLevels(visible.value));
const priority = computed(() => priorityImageBlock(visible.value));
provide(blockEnvKey, {
  ...props.context,
  mode: props.mode,
  pageWidth: PAGE_WIDTHS[props.doc.layout.width] ?? PAGE_WIDTHS.narrow,
  // Getters, so the preview follows edits: new heading levels, and pictures that arrive after the page is shown.
  get assets() {
    return props.context.assets;
  },
  get headingLevels() {
    return levels.value;
  },
  get priorityImage() {
    return priority.value;
  },
});

const blocks = computed(() =>
  visible.value
    .map((block) => ({ block, component: resolveBlock(block.type)?.render }))
    // Published pages skip unknown blocks; the editor preview shows a placeholder.
    .filter((entry) => entry.component || props.mode === "preview"),
);
const style = computed(() => themeVars(props.doc.theme, props.doc.layout, props.context.assets));
</script>

<template>
  <!-- .pages-root scopes every page style; the theme's custom properties are its only inline style. -->
  <div
    class="pages-root"
    :class="[`pages-root--${doc.layout.width}`, `pages-root--${doc.theme.appearance}`, `pages-root--btn-${doc.theme.button}`]"
    :style="style"
  >
    <!-- Each block's own root element is the page-level element (header, nav, section, ...):
         class tp-block and data-block fall through onto it, so there's no wrapper. -->
    <main class="pages-root__main">
      <component :is="component ?? UnknownBlock" v-for="{ block, component } in blocks" :key="block.id" :block="block" class="tp-block" :data-block="block.id" />
    </main>
    <footer v-if="context.branding" class="tp-branding">
      <a href="https://tololink.com/" rel="noopener">Made with ToloLink</a>
    </footer>
  </div>
</template>
