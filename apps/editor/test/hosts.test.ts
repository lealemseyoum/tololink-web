import { createFromTemplate, type PageDocument } from "@tololink-pages/core";
import { describe, expect, it, vi } from "vitest";
import { createHttpHost, HostApiError, httpHostConfigFromLocation } from "../src/hosts/http";
import { createLocalHost } from "../src/hosts/local";

describe("http host", () => {
  it("reads its config from the URL fragment and insists on https", () => {
    expect(httpHostConfigFromLocation({ hash: "#api=https://api.example.com/v1/&page=p1&token=t" })).toEqual({ api: "https://api.example.com/v1", page: "p1", token: "t" });
    expect(httpHostConfigFromLocation({ hash: "" })).toBeNull();
    expect(() => httpHostConfigFromLocation({ hash: "#api=http://evil.example&page=p&token=t" })).toThrow();
  });

  it("calls the host API with the bearer token", async () => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => new Response(JSON.stringify({ url: "https://x.test/p/a" }), { status: 200 }));
    const host = createHttpHost({ api: "https://api.test", page: "p 1", token: "tok", fetch: fetch as unknown as typeof globalThis.fetch });
    const result = await host.publish(createFromTemplate("bio_classic") as PageDocument);
    expect(result.url).toBe("https://x.test/p/a");
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://api.test/pages/p%201/publish");
    expect(init!.method).toBe("POST");
    expect((init!.headers as Record<string, string>)["Authorization"]).toBe("Bearer tok");
  });

  it("surfaces the host's error message", async () => {
    const fetch = async () => new Response(JSON.stringify({ message: "Link quota reached" }), { status: 402 });
    const host = createHttpHost({ api: "https://api.test", page: "p", token: "t", fetch: fetch as unknown as typeof globalThis.fetch });
    await expect(host.save(createFromTemplate("bio_classic") as PageDocument)).rejects.toEqual(new HostApiError(402, "Link quota reached"));
  });
});

describe("local host", () => {
  it("starts from the template and keeps saves", async () => {
    const storage = new Map<string, string>();
    const fake = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => void storage.set(k, v) } as Storage;
    const host = createLocalHost({ templateId: "card_classic", storage: fake });
    const session = await host.load();
    const doc = session.document as PageDocument;
    expect(doc.page_type.id).toBe("business_card");
    await host.save({ ...doc, seo: { ...doc.seo, title: "Mine" } });
    expect(((await host.load()).document as PageDocument).seo.title).toBe("Mine");
  });
});
