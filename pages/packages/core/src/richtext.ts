import { z } from "zod";
import { WebUrl } from "./primitives";

/**
 * Rich text for the text block: a small ProseMirror/Tiptap subset (paragraphs, bullet and
 * ordered lists, bold, italic, links). Stored as JSON, never as HTML, and rendered by an
 * allow-list, so a document can't carry markup.
 */
export const Mark = z.discriminatedUnion("type", [
  z.object({ type: z.literal("bold") }),
  z.object({ type: z.literal("italic") }),
  z.object({ type: z.literal("link"), attrs: z.object({ href: WebUrl }) }),
]);

export const TextNode = z.object({
  type: z.literal("text"),
  text: z.string().min(1).max(5000),
  marks: z.array(Mark).max(3).optional(),
});

export const Paragraph = z.object({ type: z.literal("paragraph"), content: z.array(TextNode).max(200).optional() });

export const ListItem = z.object({ type: z.literal("listItem"), content: z.array(Paragraph).min(1).max(5) });

export const List = z.object({
  type: z.enum(["bulletList", "orderedList"]),
  content: z.array(ListItem).min(1).max(50),
});

export const RichText = z.object({
  type: z.literal("doc"),
  content: z.array(z.union([Paragraph, List])).max(100),
});

export type RichText = z.infer<typeof RichText>;
export type TextNode = z.infer<typeof TextNode>;

/** Links inside rich text, in document order (their keys are `<block>/t<index>`). */
export function richTextLinks(doc: RichText): string[] {
  const hrefs: string[] = [];
  const visitText = (node: TextNode) => {
    for (const mark of node.marks ?? []) if (mark.type === "link") hrefs.push(mark.attrs.href);
  };
  for (const block of doc.content) {
    if (block.type === "paragraph") block.content?.forEach(visitText);
    else for (const item of block.content) for (const p of item.content) p.content?.forEach(visitText);
  }
  return hrefs;
}
