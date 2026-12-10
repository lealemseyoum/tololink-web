import { createFromTemplate, createBlank, type PageDocument } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { createLocalPagesHost } from "../src/hosts/local";
import { publishState } from "../src/state";
import { memoryStorage } from "./helpers";


const doc = (template = "card_classic") => createFromTemplate(template) as unknown as Record<string, unknown>;

describe("local PagesHost", () => {
  it("creates, lists, renames and removes pages", async () => {
    const host = createLocalPagesHost({ storage: memoryStorage(), baseUrl: "https://example.com/p/" });
    const page = await host.create({ title: "My card", slug: "my-card", document: doc() });
    expect(page).toMatchObject({ title: "My card", slug: "my-card", url: "https://example.com/p/my-card", page_type: "business_card", state: "draft", version: 0 });
    expect(await host.list()).toEqual([expect.objectContaining({ id: page.id, title: "My card" })]);

    const renamed = await host.rename(page.id, { title: "Work card", slug: "work" });
    expect(renamed).toMatchObject({ title: "Work card", slug: "work", url: "https://example.com/p/work" });

    await host.remove(page.id);
    expect(await host.list()).toEqual([]);
    await expect(host.editorHost(page.id).load()).rejects.toThrow();
  });

  it("checks slugs and refuses taken ones", async () => {
    const host = createLocalPagesHost({ storage: memoryStorage() });
    const a = await host.create({ title: "A", slug: "abebe", document: doc() });
    expect(await host.checkSlug("abebe")).toMatchObject({ available: false });
    expect(await host.checkSlug("abebe", a.id)).toEqual({ slug: "abebe", available: true });
    expect(await host.checkSlug("kebede")).toEqual({ slug: "kebede", available: true });
    await expect(host.create({ title: "B", slug: "abebe", document: doc() })).rejects.toThrow(/taken/);
    const b = await host.create({ title: "B", slug: "bekele", document: doc() });
    await expect(host.rename(b.id, { slug: "abebe" })).rejects.toThrow(/taken/);
  });

  it("reports the context and enforces the page limit", async () => {
    const host = createLocalPagesHost({ storage: memoryStorage(), limit: 1, uploadMaxBytes: 1000, baseUrl: "https://x.test/p/" });
    expect(await host.getContext()).toEqual({ used: 0, limit: 1, custom_branding: false, upload_max_bytes: 1000, base_url: "https://x.test/p/", can_edit: true });
    await host.create({ title: "One", slug: "one", document: doc() });
    expect((await host.getContext()).used).toBe(1);
    await expect(host.create({ title: "Two", slug: "two", document: doc() })).rejects.toThrow(/allows 1/);
    const readOnly = createLocalPagesHost({ storage: memoryStorage(), canEdit: false });
    await expect(readOnly.create({ title: "No", slug: "nope", document: doc() })).rejects.toThrow();
  });

  it("tracks the publish state through the page's EditorHost, and unpublishes", async () => {
    const host = createLocalPagesHost({ storage: memoryStorage() });
    const page = await host.create({ title: "Spring sale", slug: "spring", document: createBlank("campaign") as unknown as Record<string, unknown> });
    const editor = host.editorHost(page.id);
    const session = await editor.load();
    const d = session.document as PageDocument;
    expect(d.blocks.map((b) => b.type)).toEqual(["hero"]);
    expect(session.published_document).toBeNull();

    await editor.publish(d);
    expect((await host.list())[0]).toMatchObject({ state: "published", version: 1 });
    expect((await editor.load()).published_document).toEqual(d);
    await editor.save({ ...d, seo: { ...d.seo, title: "Summer sale" } });
    expect((await host.list())[0]!.state).toBe("changed");

    expect(await host.unpublish(page.id)).toMatchObject({ state: "draft", published_at: null });
  });

  it("still lists pages stored before 0.2 (no title or slug)", async () => {
    const storage = memoryStorage();
    const d = doc("bio_classic") as { seo: { title: string } };
    storage.setItem("tololink-pages:page:abc123", JSON.stringify({ document: { ...d, seo: { ...d.seo, title: "Old page" } }, assets: {}, updated_at: "2026-12-01T00:00:00Z", published: null }));
    const [page] = await createLocalPagesHost({ storage, baseUrl: "https://x.test/p/" }).list();
    expect(page).toMatchObject({ id: "abc123", title: "Old page", slug: "abc123", url: "https://x.test/p/abc123" });
  });

  it("refuses images over the upload limit", async () => {
    const host = createLocalPagesHost({ storage: memoryStorage(), uploadMaxBytes: 10 });
    const page = await host.create({ title: "A", slug: "abc", document: doc() });
    await expect(host.editorHost(page.id).upload!(new File(["x".repeat(20)], "a.png"))).rejects.toThrow(/under/);
  });
});

describe("publishState", () => {
  it("compares documents whatever their key order", () => {
    expect(publishState({ a: 1 }, null)).toBe("draft");
    expect(publishState({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toBe("published");
    expect(publishState({ a: 1 }, { a: 2 })).toBe("changed");
  });
});
