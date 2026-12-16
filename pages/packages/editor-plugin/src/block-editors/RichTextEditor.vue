<script setup lang="ts">
import { RichText, type RichText as RichTextValue } from "@tololink-pages/core";
import StarterKit from "@tiptap/starter-kit";
import { EditorContent, useEditor } from "@tiptap/vue-3";
import { Bold, Italic, Link as LinkIcon, List, ListOrdered } from "@lucide/vue";
import { onBeforeUnmount, ref, watch } from "vue";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

const props = defineProps<{ modelValue: Record<string, unknown> }>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, unknown>] }>();

const linkUrl = ref("");
const linkOpen = ref(false);

// Only what the text block's schema allows: paragraphs, lists, bold, italic, links.
const editor = useEditor({
  content: props.modelValue["doc"] as object,
  extensions: [
    StarterKit.configure({
      heading: false,
      blockquote: false,
      codeBlock: false,
      code: false,
      horizontalRule: false,
      strike: false,
      underline: false,
      hardBreak: false,
      link: { openOnClick: false, autolink: true, protocols: ["https", "http"], defaultProtocol: "https" },
    }),
  ],
  onUpdate: ({ editor: e }) => {
    // Parsing strips attributes the schema doesn't know (link target, list start, ...).
    const parsed = RichText.safeParse(e.getJSON());
    if (parsed.success) emit("update:modelValue", { ...props.modelValue, doc: parsed.data as RichTextValue });
  },
});

watch(
  () => props.modelValue["doc"],
  (doc) => {
    const e = editor.value;
    if (e && JSON.stringify(RichText.safeParse(e.getJSON()).data) !== JSON.stringify(doc)) e.commands.setContent(doc as object, { emitUpdate: false });
  },
);

function applyLink(): void {
  const e = editor.value;
  if (!e) return;
  if (linkUrl.value) e.chain().focus().extendMarkRange("link").setLink({ href: linkUrl.value }).run();
  else e.chain().focus().unsetLink().run();
  linkOpen.value = false;
}

onBeforeUnmount(() => editor.value?.destroy());
</script>

<template>
  <div class="rich-text">
    <div class="mb-1 flex gap-1">
      <Button variant="ghost" size="icon-sm" aria-label="Bold" :class="editor?.isActive('bold') ? 'text-primary' : ''" @click="editor?.chain().focus().toggleBold().run()"><Bold /></Button>
      <Button variant="ghost" size="icon-sm" aria-label="Italic" :class="editor?.isActive('italic') ? 'text-primary' : ''" @click="editor?.chain().focus().toggleItalic().run()"><Italic /></Button>
      <Button variant="ghost" size="icon-sm" aria-label="Bulleted list" @click="editor?.chain().focus().toggleBulletList().run()"><List /></Button>
      <Button variant="ghost" size="icon-sm" aria-label="Numbered list" @click="editor?.chain().focus().toggleOrderedList().run()"><ListOrdered /></Button>
      <Button variant="ghost" size="icon-sm" aria-label="Link" @click="linkUrl = editor?.getAttributes('link')['href'] ?? ''; linkOpen = !linkOpen"><LinkIcon /></Button>
    </div>
    <div v-if="linkOpen" class="mb-1 flex items-center gap-1">
      <Input v-model="linkUrl" type="url" aria-label="Link address" placeholder="Link address" class="flex-1" @keyup.enter="applyLink" />
      <Button @click="applyLink">Apply</Button>
    </div>
    <EditorContent :editor="editor" class="rich-text__content" />
  </div>
</template>

<style scoped>
.rich-text__content :deep(.tiptap) { min-height: 120px; padding: 8px; border: 1px solid rgba(0, 0, 0, 0.24); border-radius: 4px; outline: none; }
.rich-text__content :deep(.tiptap p) { margin: 0 0 6px; }
</style>
