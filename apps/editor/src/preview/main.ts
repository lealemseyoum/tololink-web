import { PageView } from "@tololink-pages/blocks";
import "@tololink-pages/blocks/styles/pages.css";
import { createApp, h, shallowRef } from "vue";
import { isPreviewMessage, type PreviewMessage } from "./protocol";

// The same Render.vue components as published pages, in preview mode.
const state = shallowRef<PreviewMessage | null>(null);

createApp({
  render: () => (state.value ? h(PageView, { doc: state.value.doc, context: state.value.context, mode: "preview" }) : null),
}).mount("#preview");

window.addEventListener("message", (event) => {
  if (isPreviewMessage(event.data)) state.value = event.data;
});
window.parent.postMessage({ type: "tololink-pages:preview-ready" }, "*");
