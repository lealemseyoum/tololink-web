import type { Component } from "vue";
import RichTextEditor from "./RichTextEditor.vue";

/**
 * Custom property editors for blocks the schema-driven form can't edit well, keyed by block
 * type. A custom editor receives the block's props as v-model. Every other block gets the
 * generated form.
 */
export const blockEditors: Record<string, Component> = {
  text: RichTextEditor,
};
