<script setup lang="ts">
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { onBeforeUnmount, onMounted, ref, toRaw, watch } from "vue";

const props = defineProps<{ doc: PageDocument; context: RenderContext; width: number }>();
const frame = ref<HTMLIFrameElement | null>(null);
const src = `${import.meta.env.BASE_URL}preview.html`;

function send(): void {
  // The sandboxed frame has an opaque origin, so "*" is the only target; it only receives page data.
  frame.value?.contentWindow?.postMessage(
    { type: "tololink-pages:render", doc: structuredClone(toRaw(props.doc)), context: structuredClone(toRaw(props.context)) },
    "*",
  );
}

function onMessage(event: MessageEvent): void {
  if (event.source === frame.value?.contentWindow && event.data?.type === "tololink-pages:preview-ready") send();
}

onMounted(() => window.addEventListener("message", onMessage));
onBeforeUnmount(() => window.removeEventListener("message", onMessage));
watch(() => [props.doc, props.context], send, { deep: true });
</script>

<template>
  <iframe
    ref="frame"
    class="preview-frame"
    :src="src"
    sandbox="allow-scripts"
    title="Page preview"
    :style="{ width: `${width}px` }"
  />
</template>

<style scoped>
.preview-frame {
  height: 100%;
  max-width: 100%;
  border: 1px solid #ddd;
  border-radius: 12px;
  background: #fff;
  transition: width 0.2s ease;
}
</style>
