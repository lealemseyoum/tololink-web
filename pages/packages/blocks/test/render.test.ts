import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { headingLevels, MissingLinkError, PageView, registeredBlockTypes, type RenderMode } from "../src";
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

  it("shows a sample avatar in previews only, never on a published page", async () => {
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    const profile = fx.doc.blocks.find((b) => b.type === "profile")!;
    delete profile.props["avatar_asset_id"];
    expect(await render(fx, "preview")).toContain("tp-profile__avatar--sample");
    expect(await render(fx, "publish")).not.toContain("tp-profile__avatar");
    // With a photo there is no placeholder in either mode.
    expect(await render(fixtures["link-in-bio-basic"]!, "preview")).not.toContain("tp-profile__avatar--sample");
  });

  it("draws a profile's cover image above the photo, and nothing without one", async () => {
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    const profile = fx.doc.blocks.find((b) => b.type === "profile")!;
    expect(await render(fx, "publish")).not.toContain("tp-profile__cover");
    profile.props["cover_asset_id"] = "a_cover";
    fx.context.assets["a_cover"] = { url: "https://cdn.example/cover.webp", width: 1200, height: 400 };
    const html = await render(fx, "publish");
    expect(html).toContain("tp-profile--with-cover");
    expect(html).toContain('class="tp-profile__cover"');
    expect(html).toContain("https://cdn.example/cover.webp");
    // An asset the host did not resolve draws nothing rather than a broken image.
    delete fx.context.assets["a_cover"];
    expect(await render(fx, "publish")).not.toContain("tp-profile__cover");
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
    expect(html).toContain('/contact.vcf" download data-track="save_contact"');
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
    expect(html).toContain("--page-primary:#0e7c66");
    expect(html).not.toContain("not-a-colour");
  });

  it("renders Amharic text unchanged", async () => {
    const html = await render(fixtures["amharic"]!, "publish");
    expect(html).toContain("ምርጥ የኢትዮጵያ ቡና");
  });
});

describe("semantic HTML", () => {
  const all = Object.entries(fixtures);
  const tagsOf = (html: string, tag: string) => html.match(new RegExp(`<${tag}[\\s>]`, "g"))?.length ?? 0;

  for (const [name, fx] of all) {
    it(`${name}: one main, at most one h1, no skipped heading levels, no inline block styles`, async () => {
      const html = await render(fx, "publish");
      expect(tagsOf(html, "main")).toBe(1);
      expect(tagsOf(html, "h1")).toBeLessThanOrEqual(1);
      const levels = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
      levels.forEach((level, i) => expect(level - (i ? Math.max(...levels.slice(0, i)) : 1), `${name}: ${levels}`).toBeLessThanOrEqual(1));
      // The theme's custom properties on .pages-root are the only style attribute.
      expect(html.match(/ style="/g)?.length).toBe(1);
      expect(html).not.toContain('<section class="tp-block"');
      // Every block root is identifiable.
      const visible = fx.doc.blocks.filter((b) => b.visible).length;
      expect(html.match(/ data-block="/g)?.length ?? 0).toBeLessThanOrEqual(visible);
    });
  }

  it("uses the element each block stands for", async () => {
    const bio = await render(fixtures["link-in-bio-basic"]!, "publish");
    expect(bio).toMatch(/<header class="tp-profile[^"]*tp-block" data-block="b_prof">(?:<!---->)?<img[^>]*><div class="tp-profile__text"><h1 /);
    expect(bio).toMatch(/<nav class="tp-links-nav tp-block" aria-label="Links" data-block="b_links"><ul class="tp-links">/);
    expect(bio).toMatch(/<\/main><footer class="tp-branding">/);
    const card = await render(fixtures["business-card"]!, "publish");
    expect(card).toMatch(/<address class="tp-contact-card tp-block"[^>]*><ul class="tp-contact">/);
    expect(card).toMatch(/<nav class="tp-social-nav tp-block" aria-label="Social profiles"/);
    expect(card).toMatch(/<section class="tp-text tp-block"/);
    const shop = await render(fixtures["products"]!, "publish");
    expect(shop).toMatch(/<section class="tp-products-section tp-block"[^>]*><ul class="[^"]*tp-products">(<!--\[-->)?<li><article class="tp-product tp-card">/);
    const campaign = await render(fixtures["campaign"]!, "publish");
    expect(campaign).toMatch(/<header class="tp-hero[^"]*"[^>]*><div class="tp-hero__text">(<p[^>]*>[^<]*<\/p>)?<h1 /);
  });

  it("gives a second profile or hero h2, and card titles h3 only under a section heading", () => {
    const block = (id: string, type: string, props: Record<string, unknown> = {}) => ({ id, type, props });
    expect(headingLevels([block("a", "hero"), block("b", "profile"), block("c", "product_service")])).toEqual({ a: 1, b: 2, c: 2 });
    expect(headingLevels([block("a", "profile"), block("h", "heading"), block("c", "features")])).toEqual({ a: 1, c: 3 });
    expect(headingLevels([block("l", "location", { title: "" }), block("c", "features")])).toEqual({ c: 2 });
    expect(headingLevels([block("l", "location", { title: "Visit" }), block("c", "features")])).toEqual({ c: 3 });
  });
});

describe("Telegram and WhatsApp buttons", () => {
  it("fill with the app's colour unless the block asks for the page's button style", async () => {
    const html = await render(fixtures["telegram-whatsapp"]!, "publish");
    expect(html).toMatch(/<a class="tp-button tp-button--app tp-button--telegram tp-block" href="https:\/\/tolink.et\/m1" rel="noopener" data-block="b_tg_channel"><svg class="tp-button__icon"[^>]*aria-hidden="true"/);
    expect(html).toMatch(/<a class="tp-button tp-button--app tp-block" href="https:\/\/t.me\/MeronHomesBot\?start=site_viewing"/);
    expect(html).not.toMatch(/href="(tg|whatsapp):/);
  });

  it("need every link from the host with requireLinks, except a share of the page itself", async () => {
    const fx = structuredClone(fixtures["telegram-whatsapp"]!);
    fx.context.requireLinks = true;
    await expect(render(fx, "publish")).rejects.toBeInstanceOf(MissingLinkError);
    fx.doc.blocks = fx.doc.blocks.filter((b) => b.id === "b_prof" || b.id === "b_tg_share");
    const html = await render(fx, "publish");
    expect(html).toContain('href="https://t.me/share/url?url=https%3A%2F%2Ftolink.et%2Fp%2Fmeron&amp;text=Homes%20for%20rent%20in%20Addis"');
    expect(html).toContain('data-track="share" data-key="b_tg_share"');
  });

  it("render nothing when the fields don't make a link (a document that skipped validation)", async () => {
    const fx = structuredClone(fixtures["telegram-whatsapp"]!);
    fx.doc.blocks = [{ id: "b_bad", type: "telegram", version: 1, visible: true, props: { action: "chat", label: "x", username: "javascript:alert(1)" } }];
    const html = await render(fx, "publish");
    expect(html).not.toContain("javascript");
    expect(html).not.toContain("tp-button");
  });
});

describe("embedded sample pictures", () => {
  const dot = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";
  it("show in previews but never on a published page", async () => {
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    const profile = fx.doc.blocks.find((b) => b.type === "profile")!;
    profile.props["avatar_asset_id"] = "tpl_avatar_x";
    fx.context.assets["tpl_avatar_x"] = dot;
    expect(await render(fx, "preview")).toContain(dot);
    expect(await render(fx, "publish")).not.toContain(dot);
    fx.context.assets["tpl_avatar_x"] = "data:text/html;base64,PHNjcmlwdD4=";
    expect(await render(fx, "preview")).not.toContain("data:text/html");
  });
});
