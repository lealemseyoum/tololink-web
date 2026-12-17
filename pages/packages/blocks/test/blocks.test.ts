import { BACKDROP_PATTERNS, BREAKPOINTS, createFromTemplate, getCatalog, THEME_PRESETS, WIDE_CONTAINER } from "@tololink-pages/core";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assetUrl, contrast, fontFaceCss, imageAttrs, linkHref, MIN_CONTRAST, MissingLinkError, mix, onColour, patternCss, textContrast, themeVars, type BlockEnv } from "../src";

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

  describe("backdrop", () => {
    const light = { appearance: "light", primary: "#0E7C66", background: "#FFFFFF", text: "#1A1A1A", font: "system", button: "filled", radius: "soft" } as const;
    const layout = { width: "narrow", spacing: "normal" } as const;
    const image = () => ({ ...light, backdrop: { kind: "image", image_asset_id: "a_bg", overlay: 60 } }) as never;

    it("adds nothing without a backdrop, so existing pages are unchanged", () => {
      expect(themeVars(light, layout)).not.toHaveProperty("--page-backdrop");
    });

    it("draws a gradient and takes cards and borders from its middle colour", () => {
      const vars = themeVars({ ...light, backdrop: { kind: "gradient", from: "#FFFFFF", to: "#E0F2FE", angle: 135 } }, layout);
      expect(vars["--page-backdrop"]).toBe("linear-gradient(135deg, #ffffff, #e0f2fe)");
      expect(vars["--page-background"]).toBe(mix("#ffffff", "#e0f2fe", 0.5));
    });

    it("keeps text readable on every colour of a gradient", () => {
      // Dark text, as the theme asks, would vanish on a dark gradient: the text colour flips.
      const dark = { ...light, backdrop: { kind: "gradient", from: "#0B1B2B", to: "#1E3A5F", angle: 90 } } as const;
      const vars = themeVars(dark, layout);
      expect(vars["--page-text"]).toBe("#ffffff");
      for (const end of ["#0b1b2b", "#1e3a5f"]) {
        for (const name of ["--page-text", "--page-muted", "--page-link-color"]) expect(contrast(vars[name]!, end)).toBeGreaterThanOrEqual(MIN_CONTRAST);
      }
      expect(textContrast(dark)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    });

    it("draws a built-in pattern from the theme colours, with no file and no document CSS", () => {
      for (const pattern of BACKDROP_PATTERNS) {
        const vars = themeVars({ ...light, backdrop: { kind: "pattern", pattern } }, layout);
        expect(vars["--page-backdrop"], pattern).toBe(patternCss(pattern)!.image);
        expect(vars["--page-backdrop"]).toContain("var(--page-primary)");
        expect(vars["--page-backdrop"]).not.toMatch(/url\(/);
      }
      expect(themeVars({ ...light, backdrop: { kind: "pattern", pattern: "dots" } }, layout)["--page-backdrop-size"]).toBe("22px 22px");
      expect(themeVars({ ...light, backdrop: { kind: "pattern", pattern: "dots" } }, layout)["--page-backdrop-repeat"]).toBe("repeat");
      expect(themeVars({ ...light, backdrop: { kind: "pattern", pattern: "glow" } }, layout)).not.toHaveProperty("--page-backdrop-size");
      expect(themeVars({ ...light, backdrop: { kind: "pattern", pattern: "nope" } as never }, layout)).not.toHaveProperty("--page-backdrop");
    });

    it("reports a gradient too wide for any text colour to read on", () => {
      expect(textContrast({ ...light, backdrop: { kind: "gradient", from: "#FFFFFF", to: "#0B1B2B", angle: 90 } })).toBeLessThan(MIN_CONTRAST);
      expect(textContrast(light)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    });

    it("clamps the angle and refuses bad colours instead of emitting them", () => {
      const vars = themeVars({ ...light, backdrop: { kind: "gradient", from: "red;}", to: "#112233", angle: 9999 } as never }, layout);
      expect(vars["--page-backdrop"]).toBe("linear-gradient(359deg, #ffffff, #112233)");
    });

    it("covers a picture with the background colour, using the largest resized copy up to 1600 px", () => {
      const assets = { a_bg: { url: "https://cdn.example/bg-2400.webp", variants: [{ url: "https://cdn.example/bg-800.webp", width: 800 }, { url: "https://cdn.example/bg-1600.webp", width: 1600 }, { url: "https://cdn.example/bg-2400.webp", width: 2400 }] } };
      const css = themeVars(image(), layout, assets)["--page-backdrop"]!;
      expect(css).toContain('url("https://cdn.example/bg-1600.webp")');
      expect(css).toContain("color-mix(in srgb, #ffffff 60%, transparent)");
      expect(css).not.toContain("2400");
    });

    it("clamps the overlay so the picture never hides the text colour's guarantee", () => {
      const css = themeVars({ ...light, backdrop: { kind: "image", image_asset_id: "a_bg", overlay: 0 } } as never, layout, { a_bg: "https://cdn.example/bg.webp" })["--page-backdrop"]!;
      expect(css).toContain("#ffffff 30%");
    });

    it("falls back to the flat colour when the picture is missing or its URL is not safe", () => {
      expect(themeVars(image(), layout, {})).not.toHaveProperty("--page-backdrop");
      for (const bad of ["javascript:alert(1)", "data:image/svg+xml,<svg/>", "//cdn.example/x.webp", 'https://cdn.example/a b.webp']) {
        expect(themeVars(image(), layout, { a_bg: bad })).not.toHaveProperty("--page-backdrop");
      }
    });

    it("escapes quotes and brackets in a picture URL so it can't leave url()", () => {
      const css = themeVars(image(), layout, { a_bg: 'https://cdn.example/a")}body{x:y(.webp' })["--page-backdrop"]!;
      expect(css).toContain('url("https://cdn.example/a%22%29}body{x:y%28.webp")');
      expect(css.match(/url\(/g)).toHaveLength(1);
    });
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

describe("templates", () => {
  const templates = getCatalog().templates;

  it.each(templates.map((t) => [t.template_id, t] as const))("%s keeps its text readable on its whole background", (_id, template) => {
    const doc = createFromTemplate(template.template_id);
    expect(doc.theme.backdrop, "a template keeps its background").toEqual(template.theme.backdrop);
    expect(textContrast(doc.theme)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    const vars = themeVars(doc.theme, doc.layout);
    expect(vars["--page-link-color"]).toBeDefined();
    expect(contrast(vars["--page-primary"]!, vars["--page-background"]!), "primary colour is used for buttons and accents").toBeGreaterThanOrEqual(3);
  });
});
