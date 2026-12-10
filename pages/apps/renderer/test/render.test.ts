import { readFileSync } from "node:fs";
import { mkdtemp, readFile, readdir, readlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { fixtures } from "@tololink-pages/fixtures";
import { describe, expect, it } from "vitest";
import { createEngine, KEEP_RENDERS, liveLink, minifyCss, pageLanguage, sharedStylesheet, PAGE_SCRIPT_CSP_HASH, PublishError, renderPageHtml, stripCssComments, type PublishInput } from "../src";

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
    // Only the structured-data block, which browsers don't run.
    expect(html.match(/<script[^>]*>/g) ?? []).toEqual(['<script type="application/ld+json">']);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  });

  it("marks Amharic pages", async () => {
    const fx = fixtures["amharic"]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    expect(html).toContain('<html lang="am">');
  });

  it("inlines the page stylesheet without its comments", () => {
    // Vitest stubs CSS imports, so read the file directly.
    const source = readFileSync(new URL("../../../packages/blocks/src/styles/pages.css", import.meta.url), "utf8");
    const css = stripCssComments(source);
    expect(source).toContain("/*");
    expect(css).not.toContain("/*");
    expect(css).toContain(".pages-root__main {");
  });

  it("renders identical input to identical bytes", async () => {
    for (const fx of Object.values(fixtures)) {
      const a = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
      const b = await renderPageHtml(structuredClone(fx.doc) as PageDocument, structuredClone(fx.context) as RenderContext, meta);
      expect(a).toBe(b);
    }
  });

  it("drops Vue's hydration markers from published HTML", async () => {
    for (const fx of Object.values(fixtures)) {
      const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
      expect(html).not.toMatch(/<!--(\[|\]|)-->/);
    }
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
    expect(html).toContain('<meta name="generator" content="ToloLink Pages b1; schema 1">');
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

  it("refuses host inputs with unsafe URLs, naming the field", async () => {
    const { engine } = await engineFor();
    const cases: Partial<PublishInput>[] = [
      { links: { b_links: "javascript:alert(1)" } },
      { assets: { a_avatar: "data:image/svg+xml,<svg onload=alert(1)>" } },
      { assets: { a_avatar: { url: "https://cdn.example/a.webp", variants: [{ url: "vbscript:x", width: 10 }] } } },
      { options: { beacon_url: "javascript:alert(1)" } },
      { assets: { "../x": "https://cdn.example/a.webp" } },
    ];
    for (const overrides of cases) {
      const err = await engine.publish(input(1, overrides)).catch((e) => e);
      expect(err, JSON.stringify(overrides)).toBeInstanceOf(PublishError);
      expect(err.code).toBe("invalid_input");
      expect(err.errors[0].path.length).toBeGreaterThan(0);
    }
  });

  it("escapes hostile text from the document everywhere it appears", async () => {
    const { root, engine } = await engineFor();
    const payload = `"><script>alert(1)</script><img src=x onerror=alert(1)>`;
    const doc = structuredClone(fixtures["business-card"]!.doc) as PageDocument;
    doc.seo.title = payload.slice(0, 70);
    doc.seo.description = payload;
    for (const block of doc.blocks) {
      if (block.type === "profile") Object.assign(block.props, { name: payload, bio: payload, job_title: payload.slice(0, 60) });
    }
    await engine.publish(input(1, { document: doc }));
    const html = await readFile(join(liveLink(root, "tolink", "selam"), "index.html"), "utf8");
    expect(html).not.toContain("<script>alert(1)");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    // The only <script> elements are the page script and structured data.
    expect(html.match(/<script[^>]*>/g)).toEqual(['<script type="application/ld+json">', "<script>"]);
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

describe("release 1 serving details", () => {
  it("installs hashed fonts once and links them from the page", async () => {
    const { root, engine } = await engineFor();
    await engine.publish(input(1));
    const fonts = await readdir(join(root, "assets", "fonts"));
    expect(fonts).toHaveLength(6);
    expect(fonts.every((f) => /\.[0-9a-f]{10}\.woff2$/.test(f))).toBe(true);
    const html = await readFile(join(liveLink(root, "tolink", "selam"), "index.html"), "utf8");
    const latin = fonts.find((f) => f.startsWith("noto-sans-latin-wght"))!;
    expect(html).toContain(`<link rel="preload" href="https://tolink.et/p/_assets/fonts/${latin}"`);
    // @font-face rules live in the shared stylesheet, with URLs relative to it.
    const [sheet] = (await readdir(join(root, "assets"))).filter((f) => f.endsWith(".css"));
    const css = await readFile(join(root, "assets", sheet!), "utf8");
    const ethiopic = fonts.find((f) => f.startsWith("noto-sans-ethiopic-ethiopic"))!;
    expect(css).toContain(`url("fonts/${ethiopic}")`);
    expect(css).toContain('font-family:"TP Serif"');
  });

  it("links one shared, content-hashed stylesheet instead of inlining CSS", async () => {
    const { root, engine } = await engineFor();
    await engine.publish(input(1));
    await engine.publish(input(2, { slug: "other", page_id: "pg_2" }));
    const sheets = (await readdir(join(root, "assets"))).filter((f) => f.endsWith(".css"));
    expect(sheets).toHaveLength(1);
    expect(sheets[0]).toMatch(/^pages\.[0-9a-f]{10}\.css$/);
    for (const slug of ["selam", "other"]) {
      const html = await readFile(join(liveLink(root, "tolink", slug), "index.html"), "utf8");
      expect(html.match(/<link rel="stylesheet"[^>]*>/g)).toEqual([`<link rel="stylesheet" href="https://tolink.et/p/_assets/${sheets[0]}">`]);
      expect(html).not.toContain("@font-face");
      expect(html).not.toMatch(/<style>[^<]*\.pages-root/);
    }
  });

  it("inlines the CSS for standalone pages", async () => {
    const { root, engine } = await engineFor();
    await engine.publish(input(1, { options: { standalone: true } }));
    const html = await readFile(join(liveLink(root, "tolink", "selam"), "index.html"), "utf8");
    expect(html).not.toContain('rel="stylesheet"');
    expect(html).toContain("@font-face");
    expect(html.match(/<style>/g)).toHaveLength(2);
  });

  it("names the stylesheet by its content and minifies it safely", () => {
    const manifest = { "noto-sans-latin-wght-normal.woff2": "fonts/noto-sans-latin-wght-normal.abc.woff2" };
    expect(sharedStylesheet(manifest)).toBe(sharedStylesheet(manifest));
    expect(sharedStylesheet(manifest)).toContain('url("fonts/noto-sans-latin-wght-normal.abc.woff2")');
    expect(minifyCss("/* doc */\n.pages-root :is(a, b) {\n  margin: 0 auto;\n  color: red;\n}\n@media (min-width: 768px) {\n  .x { y: z; }\n}"))
      .toBe(".pages-root :is(a, b){margin: 0 auto;color: red}@media (min-width: 768px){.x{y: z}}");
  });

  it("leaves fonts out for the system font", async () => {
    const fx = fixtures["link-in-bio-basic"]!;
    const doc = structuredClone(fx.doc) as PageDocument;
    doc.theme.font = "system";
    const html = await renderPageHtml(doc, fx.context as RenderContext, meta);
    expect(html).not.toContain("@font-face");
    expect(html).not.toContain('rel="preload"');
  });

  it("describes the person with schema.org data, using the page's own links", async () => {
    const fx = fixtures["business-card"]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    const json = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!);
    expect(json["@type"]).toBe("ProfilePage");
    expect(json.mainEntity["@type"]).toBe("Person");
    expect(json.mainEntity.sameAs).toContain("https://tolink.et/w3");
  });

  it("gives images srcset and the sharing image its size", async () => {
    const fx = fixtures["link-in-bio-basic"]!;
    const doc = structuredClone(fx.doc) as PageDocument;
    doc.seo.og_image_asset_id = "og";
    doc.blocks.push({ id: "b_img", type: "image", version: 1, visible: true, props: { asset_id: "og", alt: "Shop", aspect: "16:9" } });
    const context = {
      ...(fx.context as RenderContext),
      assets: { og: { url: "https://img.test/og.jpg", width: 1200, height: 630, variants: [{ url: "https://img.test/og-600.jpg", width: 600 }] } },
    };
    const html = await renderPageHtml(doc, context, meta);
    expect(html).toContain('<meta property="og:image:width" content="1200">');
    expect(html).toContain('srcset="https://img.test/og-600.jpg 600w, https://img.test/og.jpg 1200w"');
    expect(html).toContain('width="1200" height="630"');
  });
});

describe("metadata", () => {
  const head = async (name: string, change?: (doc: PageDocument) => void, extra: Partial<Parameters<typeof renderPageHtml>[2]> = {}) => {
    const fx = fixtures[name]!;
    const doc = structuredClone(fx.doc) as PageDocument;
    change?.(doc);
    const html = await renderPageHtml(doc, fx.context as RenderContext, { ...meta, ...extra });
    return html.slice(0, html.indexOf("</head>"));
  };

  it("types pages by page type", async () => {
    expect(await head("link-in-bio-basic")).toContain('<meta property="og:type" content="profile">');
    expect(await head("business-card")).toContain('<meta property="og:type" content="profile">');
    expect(await head("products")).toContain('<meta property="og:type" content="website">');
    expect(await head("campaign")).toContain('<meta property="og:type" content="website">');
  });

  it("has each tag once and leaves X to the Open Graph tags", async () => {
    for (const name of ["link-in-bio-basic", "business-card", "products", "campaign"]) {
      const h = await head(name);
      const tags = [...h.matchAll(/<meta (?:name|property)="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(tags).size, name).toBe(tags.length);
      expect(tags.filter((t) => t!.startsWith("twitter:"))).toEqual(["twitter:card"]);
      for (const t of ["og:title", "og:url", "og:locale", "robots"]) expect(tags).toContain(t);
      expect(h.match(/<title>/g)).toHaveLength(1);
      expect(h.match(/rel="canonical"/g)).toHaveLength(1);
    }
  });

  it("adds site name and icon from the site config, and checks the icon URL", async () => {
    const h = await head("link-in-bio-basic", undefined, { siteName: 'Tolo "Link"', faviconUrl: "https://tolink.et/favicon.png" });
    expect(h).toContain('<meta property="og:site_name" content="Tolo &quot;Link&quot;">');
    expect(h).toContain('<link rel="icon" href="https://tolink.et/favicon.png">');
    expect(await head("link-in-bio-basic", undefined, { faviconUrl: "javascript:alert(1)" })).not.toContain('rel="icon"');
  });

  it("controls indexing explicitly", async () => {
    expect(await head("link-in-bio-basic")).toContain('<meta name="robots" content="index, follow, max-image-preview:large">');
    expect(await head("link-in-bio-basic", (d) => (d.seo.noindex = true))).toContain('<meta name="robots" content="noindex, nofollow">');
  });

  it("uses the chosen language, else guesses from the title", () => {
    const doc = structuredClone(fixtures["amharic"]!.doc) as PageDocument;
    expect(pageLanguage(doc)).toBe("am");
    doc.seo.language = "en";
    expect(pageLanguage(doc)).toBe("en");
    doc.seo.title = "Abebe";
    doc.seo.language = "am";
    expect(pageLanguage(doc)).toBe("am");
    doc.seo.language = "auto";
    expect(pageLanguage(doc)).toBe("en");
  });

  it("describes the sharing image", async () => {
    const h = await head("link-in-bio-basic", (d) => (d.seo.og_image_asset_id = "a_avatar"));
    expect(h).toContain('<meta property="og:image" content=');
    expect(h).toContain('<meta property="og:image:alt" content="Abebe Kebede">');
    expect(h).toContain('<meta name="twitter:card" content="summary_large_image">');
  });
});

describe("image loading", () => {
  const imgs = async (name: string) => {
    const fx = fixtures[name]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    return [...html.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
  };

  it("loads the likely largest image first and everything else lazily", async () => {
    const campaign = await imgs("campaign");
    expect(campaign[0]).toContain('class="tp-hero__image"');
    expect(campaign[0]).toContain('loading="eager"');
    expect(campaign[0]).toContain('fetchpriority="high"');
    const products = (await imgs("products")).filter((i) => !i.includes("tp-profile__avatar"));
    expect(products[0]).toContain('fetchpriority="high"');
    for (const img of products.slice(1)) {
      expect(img).toContain('loading="lazy"');
      expect(img).not.toContain("fetchpriority");
    }
  });

  it("gives every image alt text", async () => {
    for (const name of ["link-in-bio-basic", "business-card", "products", "campaign"]) {
      for (const img of await imgs(name)) {
        expect(img, img).toMatch(/ alt="/);
      }
    }
  });
});
