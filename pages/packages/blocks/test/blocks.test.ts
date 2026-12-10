import { BREAKPOINTS, THEME_PRESETS, WIDE_CONTAINER } from "@tololink-pages/core";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assetUrl, contrast, fontFaceCss, imageAttrs, linkHref, MissingLinkError, mix, onColour, themeVars, type BlockEnv } from "../src";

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
    expect(vars["--page-primary"]).toBe("#0e7c66");
    expect(vars["--page-border-radius"]).toBe("6px");
    expect(vars["--page-content-width"]).toBe("1120px");
    expect(vars["--page-block-spacing"]).toBe("1.5rem");
    expect(vars["--page-font-family"]).not.toContain("TP Sans");
  });

  it("emits only known variables with plain values", () => {
    const vars = themeVars(
      { appearance: "dark", primary: "#5EEAD4", background: "#0F172A", text: "#F1F5F9", font: "noto_serif", button: "filled", radius: "pill" },
      { width: "narrow", spacing: "compact" },
    );
    expect(Object.keys(vars).sort()).toEqual(
      [
        "--page-background", "--page-block-spacing", "--page-border-radius", "--page-content-width", "--page-font-family",
        "--page-link-color", "--page-muted", "--page-on-primary", "--page-primary", "--page-text",
      ],
    );
    for (const value of Object.values(vars)) expect(value).not.toMatch(/[;{}<>]/);
    expect(vars["--page-primary"]).toBe("#5eead4");
    expect(vars["--page-on-primary"]).toBe("#000000");
  });

  it("keeps text, links and muted text readable (WCAG AA)", () => {
    const presets = THEME_PRESETS.map((p) => themeVars({ ...p, font: "system", button: "filled", radius: "soft" } as never, { width: "narrow", spacing: "normal" }));
    for (const v of presets) {
      for (const key of ["--page-text", "--page-muted", "--page-link-color"]) {
        expect(contrast(v[key]!, v["--page-background"]!), key).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(v["--page-on-primary"]!, v["--page-primary"]!)).toBeGreaterThanOrEqual(3);
    }
    // Light grey text on white is replaced; a pale brand colour stops being the link colour.
    const pale = themeVars(
      { appearance: "light", primary: "#FDE68A", background: "#FFFFFF", text: "#CCCCCC", font: "system", button: "filled", radius: "soft" },
      { width: "narrow", spacing: "normal" },
    );
    expect(pale["--page-text"]).toBe("#000000");
    expect(pale["--page-link-color"]).toBe("#000000");
    expect(contrast(pale["--page-muted"]!, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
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

describe("stylesheet scope", () => {
  const rules = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@(media|container)[^{]*\{/g, "")
    .split("}")
    .map((r) => r.split("{")[0]!.trim())
    .filter(Boolean);

  it("scopes every selector under .pages-root (or the published page's body class)", () => {
    for (const rule of rules) {
      for (const selector of rule.split(/,(?![^(]*\))/).map((s) => s.trim())) {
        expect(selector, selector).toMatch(/^(\.pages-root|\.pages-body\b)/);
      }
    }
  });

  it("uses no !important and no id selectors", () => {
    expect(css).not.toContain("!important");
    for (const rule of rules) expect(rule).not.toMatch(/#[a-z]/i);
  });

  it("declares a default for every variable themeVars() sets", () => {
    const vars = themeVars(
      { appearance: "light", primary: "#0E7C66", background: "#FFFFFF", text: "#1A1A1A", font: "system", button: "filled", radius: "soft" },
      { width: "narrow", spacing: "normal" },
    );
    for (const key of Object.keys(vars)) expect(css).toContain(`${key}:`);
  });
});
