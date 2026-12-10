import { existsSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixtures } from "@tololink-pages/fixtures";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createEngine, createHttpServer } from "../src";

const doc = fixtures["link-in-bio-basic"]!.doc as Record<string, unknown>;

async function start(token: string | null = null) {
  const root = await mkdtemp(join(tmpdir(), "pages-http-"));
  const engine = createEngine({ root, build: "test-build", sites: { tolink: { base_url: "https://tolink.test/p/" } } });
  const server = createHttpServer(engine, { token, build: "test-build" });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, json?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      ...(json !== undefined ? { body: typeof json === "string" ? json : JSON.stringify(json) } : {}),
    });
    const text = await res.text();
    return { status: res.status, body: text ? (JSON.parse(text) as Record<string, unknown>) : null };
  };
  return { root, server, call };
}

describe("renderer HTTP API", () => {
  let api: Awaited<ReturnType<typeof start>>;
  beforeAll(async () => {
    api = await start();
  });
  afterAll(() => api.server.close());

  it("answers health and catalog", async () => {
    expect(await api.call("GET", "/healthz")).toEqual({ status: 200, body: { ok: true, build: "test-build" } });
    const catalog = await api.call("GET", "/v1/catalog");
    expect(catalog.status).toBe(200);
    expect((catalog.body!["page_types"] as unknown[]).length).toBeGreaterThanOrEqual(4);
  });

  it("validates documents", async () => {
    const ok = await api.call("POST", "/v1/validate", { document: doc });
    expect(ok).toMatchObject({ status: 200, body: { ok: true } });
    const bad = await api.call("POST", "/v1/validate", { document: { ...doc, blocks: [{ id: "b1", type: "button", visible: true, props: { label: "", url: "javascript:alert(1)" } }] } });
    expect(bad.status).toBe(200);
    expect(bad.body).toMatchObject({ ok: false });
    expect((bad.body!["errors"] as unknown[]).length).toBeGreaterThan(0);
  });

  it("extracts links in the shape ToloLink reads", async () => {
    const res = await api.call("POST", "/v1/extract-links", { document: doc });
    expect(res.status).toBe(200);
    const links = res.body!["links"] as { key: string; url: string; block_id: string }[];
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) expect(l).toEqual(expect.objectContaining({ key: expect.any(String), url: expect.stringMatching(/^https?:/), block_id: expect.any(String) }));
    const invalid = await api.call("POST", "/v1/extract-links", { document: { schema_version: 1 } });
    expect(invalid).toMatchObject({ status: 422, body: { error: "invalid_document" } });
  });

  it("publishes and unpublishes a page", async () => {
    const links = (await api.call("POST", "/v1/extract-links", { document: doc })).body!["links"] as { key: string }[];
    const published = await api.call("POST", "/v1/publish", {
      site: "tolink",
      slug: "abebe",
      page_id: "p1",
      version: 1,
      document: doc,
      links: Object.fromEntries(links.map((l, i) => [l.key, `https://tolink.test/s${i}`])),
      assets: {},
      options: { branding: true },
    });
    expect(published).toMatchObject({ status: 200, body: { url: "https://tolink.test/p/abebe", build: "test-build" } });
    expect(existsSync(join(api.root, "sites", "tolink", "abebe"))).toBe(true);

    expect(await api.call("POST", "/v1/unpublish", { site: "tolink", slug: "abebe" })).toEqual({ status: 204, body: null });
    expect(existsSync(join(api.root, "sites", "tolink", "abebe"))).toBe(false);
  });

  it("maps engine refusals to 422 with the engine's code", async () => {
    const base = { slug: "abebe", page_id: "p1", version: 1, document: doc };
    expect(await api.call("POST", "/v1/publish", { ...base, site: "nope" })).toMatchObject({ status: 422, body: { error: "unknown_site" } });
    expect(await api.call("POST", "/v1/publish", { ...base, site: "tolink", links: { x: "javascript:alert(1)" } })).toMatchObject({ status: 422, body: { error: "invalid_input" } });
    expect(await api.call("POST", "/v1/publish", { ...base, site: "tolink", options: { require_links: true } })).toMatchObject({ status: 422, body: { error: "missing_link" } });
  });

  it("refuses malformed requests", async () => {
    expect(await api.call("POST", "/v1/publish", "{not json")).toMatchObject({ status: 400, body: { error: "bad_request" } });
    expect(await api.call("POST", "/v1/publish", { site: "tolink", slug: "a", page_id: "p", version: 0, document: doc })).toMatchObject({ status: 400 });
    expect(await api.call("POST", "/v1/validate", {})).toMatchObject({ status: 400, body: { error: "bad_request" } });
    expect(await api.call("GET", "/v1/publish")).toMatchObject({ status: 405, body: { error: "method_not_allowed" } });
    expect(await api.call("GET", "/nope")).toMatchObject({ status: 404, body: { error: "not_found" } });
    const tooBig = await api.call("POST", "/v1/validate", { document: { x: "a".repeat(5 * 1024 * 1024) } });
    expect(tooBig.status).toBe(413);
  });
});

describe("renderer HTTP API with a token", () => {
  it("requires the bearer token, except for the health check", async () => {
    const api = await start("s3cret");
    try {
      expect((await api.call("GET", "/healthz")).status).toBe(200);
      expect(await api.call("GET", "/v1/catalog")).toMatchObject({ status: 401, body: { error: "unauthorized" } });
      expect((await api.call("GET", "/v1/catalog", undefined, { Authorization: "Bearer wrong!" })).status).toBe(401);
      expect((await api.call("GET", "/v1/catalog", undefined, { Authorization: "Bearer s3cret" })).status).toBe(200);
    } finally {
      api.server.close();
    }
  });
});
