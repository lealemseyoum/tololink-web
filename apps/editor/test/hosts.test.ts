import type { PageDocument } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { createLocalStore } from "../src/hosts/local";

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
});
