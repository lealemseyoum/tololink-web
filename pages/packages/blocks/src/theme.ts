import { BACKDROP_PATTERNS, MAX_IMAGE_OVERLAY, MIN_IMAGE_OVERLAY, PAGE_WIDTHS, type AssetRef } from "@tololink-pages/core";
import { FONT_STACKS } from "./fonts";
import type { Layout, Theme } from "./types";

export { PAGE_WIDTHS };

const RADII = { square: "0", soft: "6px", rounded: "12px", pill: "999px" } as const;
const SPACING = { compact: "0.75rem", normal: "1rem", relaxed: "1.5rem" } as const;

const HEX = /^#[0-9a-f]{6}$/i;

/** WCAG AA for body text. */
export const MIN_CONTRAST = 4.5;

const DEFAULTS = { primary: "#0e7c66", background: "#ffffff", text: "#1a1a1a" } as const;

function colour(value: string, fallback: string): string {
  return HEX.test(value) ? value.toLowerCase() : fallback;
}

/** WCAG relative luminance of a #rrggbb colour. */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio of two #rrggbb colours, 1 to 21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on `hex`. */
export function onColour(hex: string): string {
  return contrast(hex, "#ffffff") >= contrast(hex, "#000000") ? "#ffffff" : "#000000";
}

/** `a` mixed with `b`, `weight` of `a` (0 to 1), as #rrggbb. */
export function mix(a: string, b: string, weight: number): string {
  const channel = (i: number) => {
    const v = Math.round(parseInt(a.slice(i, i + 2), 16) * weight + parseInt(b.slice(i, i + 2), 16) * (1 - weight));
    return v.toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/** `preferred` when it reads on every one of `surfaces`, else `fallback`. */
function readableOnAll(preferred: string, surfaces: string[], fallback: string): string {
  return surfaces.every((surface) => contrast(preferred, surface) >= MIN_CONTRAST) ? preferred : fallback;
}

/** Black or white, whichever reads better on the worst of `surfaces`. */
function bestOnAll(surfaces: string[]): string {
  const worst = (c: string) => Math.min(...surfaces.map((surface) => contrast(c, surface)));
  return worst("#ffffff") >= worst("#000000") ? "#ffffff" : "#000000";
}

/** The widest resized copy used as the page background; wider copies only slow a phone down. */
const MAX_BACKDROP_WIDTH = 1600;

/** An http(s) URL that is safe inside CSS `url("...")`, or undefined. Quotes and parentheses are escaped. */
function cssUrl(value: string | undefined): string | undefined {
  if (!value || !/^https?:\/\/[^\s\\<>]+$/i.test(value)) return undefined;
  return value.replace(/["'()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** The picture to draw behind the page: the largest resized copy up to MAX_BACKDROP_WIDTH, else the original. */
function backdropImageUrl(ref: AssetRef | undefined): string | undefined {
  if (!ref) return undefined;
  if (typeof ref === "string") return cssUrl(ref);
  const copies = (ref.variants ?? []).filter((v) => v.width <= MAX_BACKDROP_WIDTH && cssUrl(v.url)).sort((a, b) => b.width - a.width);
  return cssUrl(copies[0]?.url ?? ref.url);
}

/** A whole number clamped to a range, `fallback` when it isn't one. */
function whole(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
}

/** How much of the primary colour the strongest part of a pattern can add to the background. */
const PATTERN_STRENGTH = 0.3;

/** The colours text sits on: the background, every colour of a gradient, or a pattern at its strongest. */
function surfaces(theme: Theme): string[] {
  const background = colour(theme.background, DEFAULTS.background);
  const backdrop = theme.backdrop;
  if (backdrop?.kind === "gradient") {
    const from = colour(backdrop.from, background);
    const to = colour(backdrop.to, background);
    return [from, to, mix(from, to, 0.5)];
  }
  if (backdrop?.kind === "pattern") return [background, mix(colour(theme.primary, DEFAULTS.primary), background, PATTERN_STRENGTH)];
  return [background];
}

/**
 * The one colour that stands for the page background where a single colour is needed (cards,
 * borders, the browser bar): the background, or the middle of a gradient.
 */
export function effectiveBackground(theme: Theme): string {
  const background = colour(theme.background, DEFAULTS.background);
  const backdrop = theme.backdrop;
  if (backdrop?.kind !== "gradient") return background;
  return mix(colour(backdrop.from, background), colour(backdrop.to, background), 0.5);
}

/** A pattern's CSS: the image layers, and the tile size when it repeats (else it covers the page). */
export interface PatternCss {
  image: string;
  size?: string;
}

const INK = "color-mix(in srgb, var(--page-primary) 16%, transparent)";
const GLOW = "color-mix(in srgb, var(--page-primary) 26%, transparent)";
const HAIR = "color-mix(in srgb, var(--page-primary) 9%, transparent)";
const SHADE = "color-mix(in srgb, var(--page-text) 14%, transparent)";

/** The built-in graphic backgrounds: plain CSS in the theme's primary colour, no files. Keys are BACKDROP_PATTERNS. */
const PATTERNS: Record<(typeof BACKDROP_PATTERNS)[number], PatternCss> = {
  dots: { image: `radial-gradient(circle, ${INK} 1.6px, transparent 1.9px)`, size: "22px 22px" },
  grid: { image: `linear-gradient(${HAIR} 1px, transparent 1px), linear-gradient(90deg, ${HAIR} 1px, transparent 1px)`, size: "28px 28px" },
  stripes: { image: `repeating-linear-gradient(135deg, ${INK} 0 2px, transparent 2px 16px)` },
  rings: { image: `radial-gradient(circle, transparent 0 9px, ${INK} 9px 10px, transparent 10px 19px, ${INK} 19px 20px, transparent 20px)`, size: "48px 48px" },
  glow: {
    image: `radial-gradient(60% 45% at 12% 0%, ${GLOW}, transparent 70%), radial-gradient(50% 40% at 100% 28%, ${SHADE}, transparent 70%), radial-gradient(70% 50% at 38% 100%, ${GLOW}, transparent 70%)`,
  },
};

/** The CSS of a built-in pattern, for the editor's previews; undefined for an unknown id. */
export function patternCss(id: string): PatternCss | undefined {
  return (PATTERNS as Record<string, PatternCss>)[id];
}

/** The CSS `background-image` (and tile size) for a gradient, pattern or picture backdrop; undefined for the flat colour. */
function backdropLayers(theme: Theme, assets: Record<string, AssetRef>): PatternCss | undefined {
  const backdrop = theme.backdrop;
  if (backdrop?.kind === "gradient") {
    const [from, to] = surfaces(theme) as [string, string];
    return { image: `linear-gradient(${whole(backdrop.angle, 0, 359, 180)}deg, ${from}, ${to})` };
  }
  if (backdrop?.kind === "pattern") return patternCss(backdrop.pattern);
  if (backdrop?.kind === "image") {
    const url = backdropImageUrl(assets[backdrop.image_asset_id]);
    if (!url) return undefined;
    const cover = `color-mix(in srgb, ${colour(theme.background, DEFAULTS.background)} ${whole(backdrop.overlay, MIN_IMAGE_OVERLAY, MAX_IMAGE_OVERLAY, 60)}%, transparent)`;
    return { image: `linear-gradient(${cover}, ${cover}), url("${url}")` };
  }
  return undefined;
}

/**
 * The theme's custom properties, set on .pages-root. Only values that change with the
 * document's theme and layout are here; everything derived from them (cards, borders, button
 * colours) is defined once in pages.css. Values are re-checked, so a bad document can't
 * inject CSS, and colours are adjusted where they would fail WCAG AA contrast:
 *
 * - text on the background: falls back to black or white;
 * - links and accent text (primary on the background): fall back to the text colour;
 * - muted text: a mix of text and background, or the text colour if the mix is too faint.
 */
export function themeVars(theme: Theme, layout: Layout, assets: Record<string, AssetRef> = {}): Record<string, string> {
  const primary = colour(theme.primary, DEFAULTS.primary);
  const background = effectiveBackground(theme);
  const on = surfaces(theme);
  const text = readableOnAll(colour(theme.text, DEFAULTS.text), on, bestOnAll(on));
  const backdrop = backdropLayers(theme, assets);
  return {
    "--page-primary": primary,
    "--page-on-primary": onColour(primary),
    "--page-background": background,
    ...(backdrop ? { "--page-backdrop": backdrop.image } : {}),
    ...(backdrop?.size ? { "--page-backdrop-size": backdrop.size, "--page-backdrop-repeat": "repeat" } : {}),
    "--page-text": text,
    "--page-muted": readableOnAll(mix(text, background, 0.75), on, text),
    "--page-link-color": readableOnAll(primary, on, text),
    "--page-border-radius": RADII[theme.radius] ?? RADII.rounded,
    "--page-font-family": FONT_STACKS[theme.font] ?? FONT_STACKS.noto_sans,
    "--page-block-spacing": SPACING[layout.spacing] ?? SPACING.normal,
    "--page-content-width": `${PAGE_WIDTHS[layout.width] ?? PAGE_WIDTHS.narrow}px`,
  };
}

/**
 * The lowest contrast ratio between the page's text colour (as themeVars settles it) and any
 * colour behind it. Below MIN_CONTRAST no text colour can read everywhere, as on a gradient from
 * white to navy; the editor says so. A picture backdrop is judged by its cover colour only.
 */
export function textContrast(theme: Theme): number {
  const text = themeVars(theme, { width: "narrow", spacing: "normal" })["--page-text"]!;
  return Math.min(...surfaces(theme).map((surface) => contrast(text, surface)));
}
