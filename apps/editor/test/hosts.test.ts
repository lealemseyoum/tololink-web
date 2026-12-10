import type { PageDocument } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { createLocalStore, publishState } from "../src/hosts/local";

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
}

describe("local page store", () => {
  it("creates pages from templates, saves and lists them", async () => {
    const store = createLocalStore(memoryStorage());
    const id = store.create("card_classic");
    const host = store.host(id);
    const doc = (await host.load()).document as PageDocument;
    expect(doc.page_type.id).toBe("business_card");
    await host.save({ ...doc, seo: { ...doc.seo, title: "Mine" } });
    expect(store.list()).toEqual([expect.objectContaining({ id, title: "Mine", page_type: "business_card" })]);
    store.remove(id);
    expect(store.list()).toEqual([]);
    await expect(host.load()).rejects.toThrow();
  });

  it("names new pages, starts blank pages and tracks the publish state", async () => {
    const store = createLocalStore(memoryStorage());
    const id = store.create({ blank: "campaign" }, "  Spring sale  ");
    const host = store.host(id);
    const session = await host.load();
    const doc = session.document as PageDocument;
    expect(doc.seo.title).toBe("Spring sale");
    expect(doc.blocks.map((b) => b.type)).toEqual(["hero"]);
    expect(session.published_document).toBeNull();
    expect(store.list()[0]!.state).toBe("draft");

    await host.publish(doc);
    expect(store.list()[0]!.state).toBe("published");
    expect((await host.load()).published_document).toEqual(doc);
    await host.save({ ...doc, seo: { ...doc.seo, title: "Summer sale" } });
    expect(store.list()[0]).toMatchObject({ state: "changed", title: "Summer sale" });
  });
});

describe("publishState", () => {
  it("ignores key order", () => {
    expect(publishState({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })).toBe("published");
    expect(publishState({ a: 1 }, { a: 2 })).toBe("changed");
    expect(publishState({ a: 1 }, null)).toBe("draft");
  });
});
