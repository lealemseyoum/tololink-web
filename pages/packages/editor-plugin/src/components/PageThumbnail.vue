<script setup lang="ts">
import { PageView, type PageDocument, type RenderContext } from "@tololink-pages/blocks";
import pagesCss from "@tololink-pages/blocks/styles/pages.css?inline";
import { PREVIEW_WIDTHS, sampleAssetIds } from "@tololink-pages/core";
import { computed, onMounted, ref } from "vue";
import { useSampleAssets } from "../samples";

/**
 * A small, non-interactive picture of a page: the real page rendered at phone width and scaled
 * down, so templates and page cards show exactly what the page looks like.
 */
const props = withDefaults(defineProps<{ doc: PageDocument; assets?: Record<string, string>; scale?: number; height?: number }>(), {
  assets: () => ({}),
  scale: 0.5,
  height: 360,
});

const host = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);
const width = PREVIEW_WIDTHS.phone;

onMounted(() => {
  const shadow = host.value!.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `${pagesCss}
    :host { display: block; }
    * { pointer-events: none !important; }`;
  const mount = document.createElement("div");
  shadow.append(style, mount);
  root.value = mount;
});

// A template's own pictures are bundled with the editor; load them only when a preview uses one.
const samples = useSamplesWhenNeeded();
function useSamplesWhenNeeded() {
  return computed(() => (sampleAssetIds(props.doc).length ? useSampleAssets().value : {}));
}
const context = computed<RenderContext>(() => ({ url: "https://example.com/p/preview", links: {}, assets: { ...samples.value, ...props.assets }, beaconUrl: null, branding: false }));
</script>

<template>
  <div class="thumb" :style="{ width: `${width * scale}px`, height: `${height}px` }" aria-hidden="true">
    <div class="thumb__page" :style="{ width: `${width}px`, height: `${height / scale}px`, transform: `scale(${scale})` }">
      <div ref="host" class="thumb__host" />
      <Teleport v-if="root" :to="root">
        <PageView :doc="doc" :context="context" mode="preview" />
      </Teleport>
    </div>
  </div>
</template>

<style scoped>
.thumb { overflow: hidden; position: relative; border-radius: 14px; background: #fff; }
.thumb__page { transform-origin: top left; overflow: hidden; container-type: inline-size; }
</style>
