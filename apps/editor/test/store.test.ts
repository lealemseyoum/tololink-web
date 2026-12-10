import { createFromTemplate, type PageDocument } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { createEditorStore } from "../src/store";

const fresh = () => createEditorStore(createFromTemplate("bio_classic") as PageDocument);

describe("editor store", () => {
  it("adds only blocks the page type allows, after the selection", () => {
    const store = fresh();
    store.selectedId.value = store.doc.value.blocks[0]!.id;
    const id = store.addBlock("heading");
    expect(store.doc.value.blocks[1]!.id).toBe(id);
    expect(store.selectedId.value).toBe(id);
    expect(store.addBlock("save_contact")).toBeNull();
    expect(store.validation.value.ok).toBe(true);
  });

  it("undoes and redoes every kind of edit", () => {
    const store = fresh();
    const original = store.doc.value;
    store.toggleVisible(original.blocks[1]!.id);
    store.moveBlock(1, 2);
    expect(store.canUndo.value).toBe(true);
    store.undo();
    store.undo();
    expect(store.doc.value).toBe(original);
    store.redo();
    expect(store.doc.value.blocks[1]!.visible).toBe(false);
    store.updatePage({ seo: { ...original.seo, title: "New" } });
    expect(store.canRedo.value).toBe(false);
  });

  it("keeps the last required block", () => {
    const store = fresh();
    const profile = store.doc.value.blocks.find((b) => b.type === "profile")!;
    expect(store.removeBlock(profile.id)).toBe(false);
    store.duplicateBlock(profile.id);
    expect(store.removeBlock(profile.id)).toBe(true);
  });

  it("tracks unsaved changes", () => {
    const store = fresh();
    expect(store.dirty.value).toBe(false);
    store.toggleVisible(store.doc.value.blocks[1]!.id);
    expect(store.dirty.value).toBe(true);
    store.markSaved(store.doc.value);
    expect(store.dirty.value).toBe(false);
  });

  it("reports validation errors by block", () => {
    const store = fresh();
    const links = store.doc.value.blocks.find((b) => b.type === "link_list")!;
    store.updateBlock(links.id, { props: { items: [{ id: "i_bad", label: "x", url: "javascript:alert(1)", visible: true }] } });
    expect(store.errors.value.some((e) => e.block_id === links.id)).toBe(true);
  });

  it("clears a block's sample-content mark on its first edit only", () => {
    const store = fresh();
    const [profile, links] = store.doc.value.blocks;
    expect(profile!.sample).toBe(true);
    store.updateBlock(profile!.id, { props: { ...profile!.props, name: "Abebe" } });
    store.toggleVisible(links!.id);
    expect(store.doc.value.blocks[0]!.sample).toBeUndefined();
    expect(store.doc.value.blocks[1]!.sample).toBe(true);
    expect(store.validation.value.ok).toBe(true);
  });
});
