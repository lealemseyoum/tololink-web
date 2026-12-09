import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { MissingLinkError, PageView, registeredBlockTypes, type RenderMode } from "../src";
import { fixtures, type Fixture } from "./fixtures";

async function render(fx: Fixture, mode: RenderMode): Promise<string> {
  const app = createSSRApp({ render: () => h(PageView, { doc: fx.doc, context: fx.context, mode }) });
  return renderToString(app);
}

describe("PageView", () => {
  it("registers the core blocks", () => {
    expect(registeredBlockTypes()).toEqual(["button", "divider", "heading", "link_list", "profile"]);
  });

  it("uses short links, never typed destinations, on published pages", async () => {
    const html = await render(fixtures["link-in-bio-basic"]!, "publish");
    expect(html).toContain('href="https://tolink.et/k3x9a"');
    expect(html).not.toContain("shop.example.com");
    expect(html).not.toContain("Old menu"); // hidden item
  });

  it("refuses to publish a button without a short link", async () => {
    const fx = structuredClone(fixtures["link-in-bio-basic"]!);
    delete fx.context.links["b_cta"];
    await expect(render(fx, "publish")).rejects.toBeInstanceOf(MissingLinkError);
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
