<script setup lang="ts">
import { computed, provide } from "vue";
import { blockEnvKey, type RenderMode } from "./context";
import { resolveBlock } from "./registry";
import { PAGE_WIDTHS, themeVars } from "./theme";
import type { PageDocument, RenderContext } from "./types";
import UnknownBlock from "./UnknownBlock.vue";

const props = defineProps<{ doc: PageDocument; context: RenderContext; mode: RenderMode }>();

provide(blockEnvKey, { ...props.context, mode: props.mode, pageWidth: PAGE_WIDTHS[props.doc.layout.width] ?? PAGE_WIDTHS.narrow });

const blocks = computed(() =>
  props.doc.blocks
    .filter((block) => block.visible)
    .map((block) => ({ block, component: resolveBlock(block.type)?.render }))
    // Published pages skip unknown blocks; the editor preview shows a placeholder.
    .filter((entry) => entry.component || props.mode === "preview"),
);
const style = computed(() => themeVars(props.doc.theme, props.doc.layout));
</script>

<template>
  <main
    class="tp-page"
    :class="[`tp-page--${doc.layout.width}`, `tp-page--${doc.theme.appearance}`, `tp-btn--${doc.theme.button}`]"
    :style="style"
  >
    <div class="tp-page__column">
      <section v-for="{ block, component } in blocks" :key="block.id" class="tp-block" :data-block="block.id">
        <component :is="component ?? UnknownBlock" :block="block" />
      </section>
      <footer v-if="context.branding" class="tp-branding">
        <a href="https://tololink.com/" rel="noopener">Made with ToloLink</a>
      </footer>
    </div>
  </main>
</template>
