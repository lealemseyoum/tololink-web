<script setup lang="ts">
import { PageView, type PageDocument, type RenderContext } from "@tololink-pages/blocks";
import pagesCss from "@tololink-pages/blocks/styles/pages.css?inline";
import { computed, onMounted, ref } from "vue";

const props = defineProps<{ doc: PageDocument; context: RenderContext; width: number; selectedId: string | null }>();
const emit = defineEmits<{ select: [id: string] }>();

// The page renders into a shadow root: page CSS can't leak into the editor or the other way
// round, and container queries respond to the preview width, not the window.
const host = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);

onMounted(() => {
  const shadow = host.value!.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `${pagesCss}
    :host { display: block; }
    .tp-block { cursor: pointer; outline-offset: 4px; border-radius: 4px; }
    .tp-block:hover { outline: 1px dashed rgba(25, 118, 210, 0.6); }
    .tp-block[data-selected] { outline: 2px solid #1976d2; }
    a, button { pointer-events: none; }`;
  const mount = document.createElement("div");
  mount.addEventListener("click", (event) => {
    const block = (event.target as Element).closest("[data-block]");
    if (block) emit("select", block.getAttribute("data-block")!);
  });
  shadow.append(style, mount);
  root.value = mount;
});

// PageView reads the context once, so a change of assets or branding remounts it.
const contextKey = computed(() => JSON.stringify([props.context.assets, props.context.branding]));
const selectionCss = computed(() => (props.selectedId ? `[data-block="${CSS.escape(props.selectedId)}"]` : null));
</script>

<template>
  <div class="page-preview" :style="{ width: `${width}px` }">
    <div ref="host" class="page-preview__host" />
    <Teleport v-if="root" :to="root">
      <PageView :key="contextKey" :doc="doc" :context="context" mode="preview" />
      <component :is="'style'" v-if="selectionCss">{{ selectionCss }} { outline: 2px solid #1976d2; }</component>
    </Teleport>
  </div>
</template>

<style scoped>
.page-preview {
  max-width: 100%;
  height: 100%;
  overflow-y: auto;
  border: 1px solid #ddd;
  border-radius: 12px;
  background: #fff;
  transition: width 0.2s ease;
  container-type: inline-size;
}
</style>
