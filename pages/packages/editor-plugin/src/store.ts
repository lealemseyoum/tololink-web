import {
  cloneBlock,
  getBlockDefinition,
  getPageType,
  migrate,
  newId,
  validate,
  type Block,
  type PageDocument,
  type ValidationError,
} from "@tololink-pages/core";
import { computed, ref, shallowRef } from "vue";

const HISTORY_LIMIT = 100;

/**
 * Editor state: the document, the selection and undo/redo. Every change replaces the
 * document with a new snapshot, so undo and redo work for every operation without
 * per-operation code (documents are small).
 */
export function createEditorStore(initial: PageDocument) {
  const doc = shallowRef<PageDocument>(initial);
  const past = shallowRef<PageDocument[]>([]);
  const future = shallowRef<PageDocument[]>([]);
  const selectedId = ref<string | null>(null);
  /** The last document the host saved (or loaded), for the unsaved-changes state. */
  const saved = shallowRef<PageDocument>(initial);

  const validation = computed(() => validate(doc.value));
  const errors = computed<ValidationError[]>(() => (validation.value.ok ? [] : validation.value.errors));
  const pageType = computed(() => getPageType(doc.value.page_type.id));
  const selected = computed(() => doc.value.blocks.find((b) => b.id === selectedId.value) ?? null);

  function commit(next: PageDocument): void {
    past.value = [...past.value, doc.value].slice(-HISTORY_LIMIT);
    future.value = [];
    doc.value = next;
  }

  function edit(mutate: (draft: PageDocument) => void): void {
    const draft = structuredClone(doc.value);
    mutate(draft);
    commit(draft);
  }

  function undo(): void {
    const previous = past.value.at(-1);
    if (!previous) return;
    future.value = [doc.value, ...future.value];
    past.value = past.value.slice(0, -1);
    doc.value = previous;
  }

  function redo(): void {
    const next = future.value[0];
    if (!next) return;
    past.value = [...past.value, doc.value];
    future.value = future.value.slice(1);
    doc.value = next;
  }

  function isRequired(block: Block): boolean {
    const required = pageType.value?.required_blocks ?? [];
    return required.includes(block.type) && doc.value.blocks.filter((b) => b.type === block.type).length === 1;
  }

  function addBlock(type: string, afterId: string | null = selectedId.value): string | null {
    const def = getBlockDefinition(type);
    if (!def || !pageType.value?.allowed_blocks.includes(type)) return null;
    const block = cloneBlock({ id: "b_new", type, version: def.version, visible: true, props: structuredClone(def.defaults) as Record<string, unknown> });
    edit((d) => {
      const index = afterId ? d.blocks.findIndex((b) => b.id === afterId) : -1;
      d.blocks.splice(index >= 0 ? index + 1 : d.blocks.length, 0, block);
    });
    selectedId.value = block.id;
    return block.id;
  }

  function duplicateBlock(id: string): void {
    const index = doc.value.blocks.findIndex((b) => b.id === id);
    const source = doc.value.blocks[index];
    if (!source) return;
    const copy = cloneBlock(source);
    edit((d) => d.blocks.splice(index + 1, 0, copy));
    selectedId.value = copy.id;
  }

  /** Required blocks can only be hidden, never removed. */
  function removeBlock(id: string): boolean {
    const block = doc.value.blocks.find((b) => b.id === id);
    if (!block || isRequired(block)) return false;
    edit((d) => {
      d.blocks = d.blocks.filter((b) => b.id !== id);
    });
    if (selectedId.value === id) selectedId.value = null;
    return true;
  }

  function toggleVisible(id: string): void {
    edit((d) => {
      const block = d.blocks.find((b) => b.id === id);
      if (block) block.visible = !block.visible;
    });
  }

  function moveBlock(from: number, to: number): void {
    if (from === to || from < 0 || to < 0 || from >= doc.value.blocks.length || to >= doc.value.blocks.length) return;
    edit((d) => {
      const [block] = d.blocks.splice(from, 1);
      d.blocks.splice(to, 0, block!);
    });
  }

  /** Applies an edit to a block. Its first edit also clears the template's "sample content" mark. */
  function updateBlock(id: string, patch: Partial<Pick<Block, "props" | "style" | "responsive">>): void {
    edit((d) => {
      const block = d.blocks.find((b) => b.id === id);
      if (!block) return;
      Object.assign(block, structuredClone(patch));
      delete block.sample;
    });
  }

  function updatePage(patch: Partial<Pick<PageDocument, "theme" | "layout" | "seo">>): void {
    edit((d) => Object.assign(d, structuredClone(patch)));
  }

  /** Replaces everything, e.g. on a new init from the host. Clears history. */
  function load(input: unknown): void {
    doc.value = migrate(input) as unknown as PageDocument;
    saved.value = doc.value;
    past.value = [];
    future.value = [];
    selectedId.value = null;
  }

  return {
    doc,
    selectedId,
    selected,
    pageType,
    validation,
    errors,
    dirty: computed(() => doc.value !== saved.value),
    markSaved: (document: PageDocument) => {
      saved.value = document;
    },
    canUndo: computed(() => past.value.length > 0),
    canRedo: computed(() => future.value.length > 0),
    undo,
    redo,
    isRequired,
    addBlock,
    duplicateBlock,
    removeBlock,
    toggleVisible,
    moveBlock,
    updateBlock,
    updatePage,
    load,
    newItemId: () => newId("i"),
  };
}

export type EditorStore = ReturnType<typeof createEditorStore>;
