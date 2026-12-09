import { mkdtemp, readFile, readdir, readlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { fixtures } from "@tololink-pages/fixtures";
import { describe, expect, it } from "vitest";
import { createEngine, KEEP_RENDERS, liveLink, PAGE_SCRIPT_CSP_HASH, PublishError, renderPageHtml, type PublishInput } from "../src";

const meta = { pageId: "pg_1", version: 1 };

describe("renderPageHtml", () => {
  for (const [name, fx] of Object.entries(fixtures)) {
    it(`renders fixture ${name} as its expectations say`, async () => {
      const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
      expect(html.startsWith("<!doctype html>")).toBe(true);
      for (const s of fx.expect.contains) expect(html).toContain(s);
      for (const s of fx.expect.absent) expect(html).not.toContain(s);
    });
  }

  it("adds SEO and Open Graph tags and the page script", async () => {
    const fx = fixtures["link-in-bio-basic"]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    expect(html).toContain('<link rel="canonical" href="https://tolink.et/p/abebe">');
    expect(html).toContain('<meta property="og:title" content="Abebe Kebede">');
    expect(html).toContain('data-beacon="https://tolink.et/p/_e"');
    expect(html).toContain("<script>(()=>{");
  });

  it("has no script without a beacon or share button", async () => {
    const fx = fixtures["unknown-block"]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    expect(html).not.toContain("<script");
    expect(html).toContain('<meta name="robots" content="noindex">');
  });

  it("marks Amharic pages", async () => {
    const fx = fixtures["amharic"]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    expect(html).toContain('<html lang="am">');
  });

  it("exposes a stable CSP hash for the web server", () => {
    expect(PAGE_SCRIPT_CSP_HASH).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
  });
});

async function engineFor() {
  const root = await mkdtemp(join(tmpdir(), "pages-"));
  return { root, engine: createEngine({ root, build: "b1", sites: { tolink: { base_url: "https://tolink.et/p/" } } }) };
}

function input(version: number, overrides: Partial<PublishInput> = {}): PublishInput {
  const fx = fixtures["business-card"]!;
  const ctx = fx.context as RenderContext;
  return {
    site: "tolink",
    slug: "selam",
    page_id: "pg_1",
    version,
    document: fx.doc,
    links: ctx.links,
    assets: ctx.assets,
    options: { beacon_url: ctx.beaconUrl, require_links: true },
    ...overrides,
  };
}

describe("engine.publish", () => {
  it("writes index.html and contact.vcf and switches the live link atomically, keeping the last renders", async () => {
    const { root, engine } = await engineFor();
    for (let v = 1; v <= KEEP_RENDERS + 2; v++) {
      expect(await engine.publish(input(v))).toEqual({ url: "https://tolink.et/p/selam", build: "b1", files: ["index.html", "contact.vcf"] });
    }
    const last = KEEP_RENDERS + 2;
    const live = liveLink(root, "tolink", "selam");
    expect(await readlink(live)).toBe(`../../pages/pg_1/${last}-b1`);
    const html = await readFile(join(live, "index.html"), "utf8");
    expect(html).toContain(`data-version="${last}"`);
    expect(html).toContain('download="Selam Tesfaye.vcf"');
    expect(await readFile(join(live, "contact.vcf"), "utf8")).toContain("FN:Selam Tesfaye");
    expect((await readdir(join(root, "pages", "pg_1"))).sort()).toEqual([3, 4, 5].map((v) => `${v}-b1`));
  });

  it("is idempotent", async () => {
    const { engine } = await engineFor();
    await engine.publish(input(1));
    await expect(engine.publish(input(1))).resolves.toMatchObject({ build: "b1" });
  });

  it("refuses invalid documents with the validation errors", async () => {
    const { engine } = await engineFor();
    const err = await engine.publish(input(1, { document: fixtures["empty"]!.doc })).catch((e) => e);
    expect(err).toBeInstanceOf(PublishError);
    expect(err.code).toBe("invalid_document");
    expect(err.errors.length).toBeGreaterThan(0);
  });

  it("refuses a missing link only when the host requires links", async () => {
    const { engine } = await engineFor();
    const err = await engine.publish(input(1, { links: {} })).catch((e) => e);
    expect(err).toMatchObject({ code: "missing_link" });
    await expect(engine.publish(input(1, { links: {}, options: {} }))).resolves.toMatchObject({ build: "b1" });
  });

  it("reports documents that can't be migrated as invalid", async () => {
    const { engine } = await engineFor();
    expect(engine.validate({ blocks: [] })).toMatchObject({ ok: false, errors: [{ path: ["schema_version"] }] });
    await expect(engine.publish(input(1, { document: { schema_version: 99 } }))).rejects.toMatchObject({ code: "invalid_document" });
  });

  it("refuses unknown sites and unsafe slugs", async () => {
    const { engine } = await engineFor();
    await expect(engine.publish(input(1, { site: "other" }))).rejects.toMatchObject({ code: "unknown_site" });
    await expect(engine.publish(input(1, { slug: "../etc" }))).rejects.toMatchObject({ code: "invalid_document" });
  });

  it("unpublishes by removing the live link", async () => {
    const { root, engine } = await engineFor();
    await engine.publish(input(1));
    await engine.unpublish({ site: "tolink", slug: "selam" });
    await expect(readlink(liveLink(root, "tolink", "selam"))).rejects.toThrow();
  });
});

describe("engine contract", () => {
  it("lists the links a host must resolve before publishing", async () => {
    const { engine } = await engineFor();
    expect(engine.extractLinks(fixtures["business-card"]!.doc).map((l) => l.key)).toEqual([
      "b_contact/website", "b_text/t0", "b_social/i_linkedin", "b_social/i_x",
    ]);
  });

  it("creates publishable pages from every template", async () => {
    const { engine } = await engineFor();
    for (const t of engine.getCatalog().templates) {
      const doc = engine.createFromTemplate(t.template_id);
      expect(engine.validate(doc).ok).toBe(true);
      await expect(engine.publish({ site: "tolink", slug: t.template_id.replace("_", "-"), page_id: `p_${t.template_id}`, version: 1, document: doc })).resolves.toBeTruthy();
    }
  });
});
