import { mkdtemp, readFile, readdir, readlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { fixtures } from "@tololink-pages/fixtures";
import { describe, expect, it } from "vitest";
import { KEEP_RENDERS, liveLink } from "../src/files";
import { BEACON_SCRIPT_CSP_HASH, renderPageHtml } from "../src/html";
import { runJob, type RenderJob } from "../src/jobs";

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

  it("adds SEO and Open Graph tags and the beacon", async () => {
    const fx = fixtures["link-in-bio-basic"]!;
    const html = await renderPageHtml(fx.doc as PageDocument, fx.context as RenderContext, meta);
    expect(html).toContain('<link rel="canonical" href="https://tolink.et/p/abebe">');
    expect(html).toContain('<meta property="og:title" content="Abebe Kebede">');
    expect(html).toContain('data-beacon="https://tolink.et/p/_e"');
    expect(html).toContain("<script>(()=>{");
  });

  it("has no script when there is no beacon", async () => {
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

  it("exposes a stable CSP hash for nginx", () => {
    expect(BEACON_SCRIPT_CSP_HASH).toMatch(/^'sha256-[A-Za-z0-9+/]+=*'$/);
  });
});

function publishJob(version: number, overrides: Partial<Extract<RenderJob, { kind: "publish" }>> = {}): RenderJob {
  const fx = fixtures["link-in-bio-basic"]!;
  return {
    kind: "publish",
    job_id: `j${version}`,
    page_id: "pg_1",
    version,
    host: "tolink.et",
    slug: "abebe",
    doc: fx.doc as PageDocument,
    context: fx.context as RenderContext,
    ...overrides,
  };
}

describe("runJob", () => {
  it("writes files and switches the live link atomically, keeping the last renders", async () => {
    const root = await mkdtemp(join(tmpdir(), "pages-"));
    const cfg = { root, build: "b1" };
    for (let v = 1; v <= KEEP_RENDERS + 2; v++) {
      expect(await runJob(publishJob(v), cfg)).toMatchObject({ ok: true, build: "b1" });
    }
    const last = KEEP_RENDERS + 2;
    expect(await readlink(liveLink(root, "tolink.et", "abebe"))).toBe(`../../pages/pg_1/${last}-b1`);
    const html = await readFile(join(liveLink(root, "tolink.et", "abebe"), "index.html"), "utf8");
    expect(html).toContain('data-version="' + last + '"');
    expect((await readdir(join(root, "pages", "pg_1"))).sort()).toEqual(
      [3, 4, 5].map((v) => `${v}-b1`),
    );
  });

  it("is idempotent and writes the vCard for business cards", async () => {
    const root = await mkdtemp(join(tmpdir(), "pages-"));
    const job = publishJob(1, { vcard: "BEGIN:VCARD\r\nVERSION:3.0\r\nFN:Abebe\r\nEND:VCARD\r\n" });
    await runJob(job, { root, build: "b1" });
    expect(await runJob(job, { root, build: "b1" })).toMatchObject({ ok: true });
    const vcf = await readFile(join(liveLink(root, "tolink.et", "abebe"), "contact.vcf"), "utf8");
    expect(vcf).toContain("FN:Abebe");
  });

  it("unpublishes by removing the live link", async () => {
    const root = await mkdtemp(join(tmpdir(), "pages-"));
    await runJob(publishJob(1), { root, build: "b1" });
    await runJob({ kind: "unpublish", job_id: "u", page_id: "pg_1", host: "tolink.et", slug: "abebe" }, { root, build: "b1" });
    await expect(readlink(liveLink(root, "tolink.et", "abebe"))).rejects.toThrow();
  });

  it("fails the job, not the worker, on a missing short link or unsafe slug", async () => {
    const root = await mkdtemp(join(tmpdir(), "pages-"));
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    (fx.context as RenderContext).links = {};
    const missing = await runJob(publishJob(1, { context: fx.context as RenderContext }), { root, build: "b1" });
    expect(missing).toMatchObject({ ok: false });
    expect(missing.error).toContain("no short link");
    const unsafe = await runJob(publishJob(1, { slug: "../etc" }), { root, build: "b1" });
    expect(unsafe).toMatchObject({ ok: false });
  });
});
