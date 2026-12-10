import { BREAKPOINTS, WIDE_CONTAINER } from "@tololink-pages/core";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assetUrl, fontFaceCss, imageAttrs, linkHref, MissingLinkError, onColour, themeVars, type BlockEnv } from "../src";

const css = readFileSync(new URL("../src/styles/pages.css", import.meta.url), "utf8");

describe("design tokens", () => {
  it("uses only token values in media and container queries", () => {
    const media = [...css.matchAll(/@media \(min-width: (\d+)px\)/g)].map((m) => Number(m[1]));
    const container = [...css.matchAll(/@container \(min-width: (\d+)px\)/g)].map((m) => Number(m[1]));
    expect(media.length).toBeGreaterThan(0);
    for (const w of media) expect(Object.values(BREAKPOINTS)).toContain(w);
    for (const w of container) expect([WIDE_CONTAINER, ...Object.values(BREAKPOINTS)]).toContain(w);
  });
});

describe("theme", () => {
  it("picks readable text for buttons", () => {
    expect(onColour("#0E7C66")).toBe("#ffffff");
    expect(onColour("#5EEAD4")).toBe("#000000");
    expect(onColour("#FBBF24")).toBe("#000000");
  });

  it("falls back on bad values instead of emitting them", () => {
    const vars = themeVars(
      { appearance: "light", primary: "red;}", background: "#FFFFFF", text: "#000000", font: "system", button: "shadow", radius: "soft" } as never,
      { width: "wide", spacing: "relaxed" },
    );
    expect(vars["--tp-primary"]).toBe("#0e7c66");
    expect(vars["--tp-radius"]).toBe("6px");
    expect(vars["--tp-width"]).toBe("1120px");
    expect(vars["--tp-font"]).not.toContain("TP Sans");
  });

  it("writes @font-face rules with Ethiopic ranges", () => {
    const faces = fontFaceCss(["TP Serif"], (f) => `/fonts/${f}`);
    expect(faces).toContain('font-family:"TP Serif"');
    expect(faces).toContain("/fonts/noto-serif-ethiopic-ethiopic-wght-normal.woff2");
    expect(faces).toContain("U+1200-1399");
    expect(faces).not.toContain("TP Sans");
  });
});

describe("images", () => {
  const env = (assets: BlockEnv["assets"]) => ({ assets, pageWidth: 480 }) as BlockEnv;

  it("passes a plain URL through", () => {
    expect(imageAttrs(env({ a: "https://img.test/a.jpg" }), "a", 480)).toEqual({ src: "https://img.test/a.jpg" });
  });

  it("builds srcset and sizes from resized copies", () => {
    const attrs = imageAttrs(
      env({ a: { url: "https://img.test/a.jpg", width: 2000, height: 1000, variants: [{ url: "https://img.test/a-480.jpg", width: 480 }, { url: "https://img.test/a-960.jpg", width: 960 }] } }),
      "a",
      480,
    );
    expect(attrs).toEqual({
      src: "https://img.test/a.jpg",
      width: 2000,
      height: 1000,
      srcset: "https://img.test/a-480.jpg 480w, https://img.test/a-960.jpg 960w, https://img.test/a.jpg 2000w",
      sizes: "(min-width: 480px) 480px, 100vw",
    });
  });
});

describe("URLs in blocks", () => {
  const env = (overrides: Partial<BlockEnv> = {}): BlockEnv => ({
    url: "https://tolink.et/p/a",
    links: {},
    assets: {},
    beaconUrl: null,
    branding: false,
    mode: "publish",
    pageWidth: 480,
    headingLevels: {},
    ...overrides,
  });

  it("never turns a non-http(s) URL into an href", () => {
    expect(linkHref(env(), "b/1", "javascript:alert(1)")).toBeUndefined();
    expect(linkHref(env({ links: { "b/1": "javascript:alert(1)" } }), "b/1", "https://ok.example/")).toBe("https://ok.example/");
    expect(linkHref(env({ links: { "b/1": "https://tolink.et/x" } }), "b/1", "https://ok.example/")).toBe("https://tolink.et/x");
    expect(() => linkHref(env({ requireLinks: true, links: { "b/1": "data:text/html,x" } }), "b/1", "https://ok.example/")).toThrow(MissingLinkError);
  });

  it("drops unsafe image URLs and variants", () => {
    const assets = {
      bad: "javascript:alert(1)",
      mixed: { url: "https://cdn.example/a.webp", width: 800, height: 600, variants: [{ url: "data:image/png;base64,AA", width: 400 }] },
    } as unknown as BlockEnv["assets"];
    expect(assetUrl({ assets }, "bad")).toBeUndefined();
    expect(imageAttrs(env({ assets }), "bad", 480)).toBeUndefined();
    const attrs = imageAttrs(env({ assets }), "mixed", 480)!;
    expect(attrs.src).toBe("https://cdn.example/a.webp");
    expect(attrs.srcset).toBeUndefined();
  });
});
