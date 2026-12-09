import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { MissingLinkError, PageView, registeredBlockTypes, type RenderMode } from "../src";
import { fixtures, type Fixture } from "./fixtures";
import { getCatalog } from "@tololink-pages/core";

async function render(fx: Fixture, mode: RenderMode): Promise<string> {
  const app = createSSRApp({ render: () => h(PageView, { doc: fx.doc, context: fx.context, mode }) });
  return renderToString(app);
}

describe("PageView", () => {
  it("registers the core blocks", () => {
    expect(registeredBlockTypes()).toEqual(getCatalog().blocks.map((b) => b.type));
  });

  it("uses the host's links in place of original URLs", async () => {
    const html = await render(fixtures["link-in-bio-basic"]!, "publish");
    expect(html).toContain('href="https://tolink.et/k3x9a"');
    expect(html).not.toContain("shop.example.com");
    expect(html).not.toContain("Old menu"); // hidden item
  });

  it("keeps the original URL for a missing link unless the host requires links", async () => {
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    delete fx.context.links["b_cta"];
    expect(await render(fx, "publish")).toContain('href="https://maps.example.com/roastery"');
    fx.context.requireLinks = true;
    await expect(render(fx, "publish")).rejects.toBeInstanceOf(MissingLinkError);
  });

  it("renders business card blocks: role, tel/mailto with tracking, rich text, social, save contact", async () => {
    const html = await render(fixtures["business-card"]!, "publish");
    expect(html).toContain("Head of sales · Tolo PLC");
    expect(html).toContain('href="tel:+251911234567" data-track="phone"');
    expect(html).toContain('href="mailto:selam@tolo.example" data-track="email"');
    expect(html).toContain("<strong>wholesale</strong>");
    expect(html).toContain('<a href="https://tolink.et/w2" rel="noopener">catalogue</a>');
    expect(html).toContain('href="https://tolink.et/w3"');
    expect(html).toContain('href="contact.vcf" download data-track="save_contact"');
    expect(html).toContain('data-share');
  });

  it("falls back to typed http(s) URLs in the editor preview", async () => {
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    fx.context.links = {};
    const html = await render(fx, "preview");
    expect(html).toContain('href="https://shop.example.com/"');
  });

  it("skips unknown blocks when publishing and shows a placeholder in preview", async () => {
    const fx = fixtures["unknown-block"]!;
    expect(await render(fx, "publish")).not.toContain("Unsupported block");
    expect(await render(fx, "preview")).toContain("Unsupported block");
  });

  it("drops invalid theme colours", async () => {
    const html = await render(fixtures["empty"]!, "publish");
    expect(html).toContain("--tp-primary:#0e7c66");
    expect(html).not.toContain("not-a-colour");
  });

  it("renders Amharic text unchanged", async () => {
    const html = await render(fixtures["amharic"]!, "publish");
    expect(html).toContain("ምርጥ የኢትዮጵያ ቡና");
  });
});
