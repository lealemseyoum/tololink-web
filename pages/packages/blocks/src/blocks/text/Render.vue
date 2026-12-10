<script setup lang="ts">
import type { RichText, TextNode } from "@tololink-pages/core";
import { h, type VNode } from "vue";
import { linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

const props = defineProps<{ block: Block<{ doc: RichText }> }>();
const env = useBlockEnv();
const align = props.block.style?.["align"];

// Allow-list renderer: only these node and mark types exist, and text is always escaped by Vue.
function render(): VNode[] {
  let linkIndex = 0;
  const text = (node: TextNode): VNode | string => {
    let out: VNode | string = node.text;
    for (const mark of node.marks ?? []) {
      if (mark.type === "bold") out = h("strong", out);
      else if (mark.type === "italic") out = h("em", out);
    }
    const link = node.marks?.find((m) => m.type === "link");
    if (link && link.type === "link") {
      const href = linkHref(env, `${props.block.id}/t${linkIndex++}`, link.attrs.href);
      out = h("a", { href, rel: "noopener" }, [out]);
    }
    return out;
  };
  const paragraph = (p: { content?: TextNode[] }) => h("p", (p.content ?? []).map(text));
  const children = props.block.props.doc.content.map((node) =>
    node.type === "paragraph"
      ? paragraph(node)
      : h(node.type === "bulletList" ? "ul" : "ol", node.content.map((item) => h("li", item.content.map(paragraph)))),
  );
  return children;
}
</script>

<template>
  <section class="tp-text" :class="align ? `tp-align--${align}` : ''">
    <component :is="render" />
  </section>
</template>
