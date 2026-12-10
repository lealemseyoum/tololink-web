import { PAGE_WIDTHS } from "@tololink-pages/core";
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

/** `preferred` when it reads on `background`, else `fallback`. */
function readable(preferred: string, background: string, fallback: string): string {
  return contrast(preferred, background) >= MIN_CONTRAST ? preferred : fallback;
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
export function themeVars(theme: Theme, layout: Layout): Record<string, string> {
  const primary = colour(theme.primary, DEFAULTS.primary);
  const background = colour(theme.background, DEFAULTS.background);
  const text = readable(colour(theme.text, DEFAULTS.text), background, onColour(background));
  return {
    "--page-primary": primary,
    "--page-on-primary": onColour(primary),
    "--page-background": background,
    "--page-text": text,
    "--page-muted": readable(mix(text, background, 0.75), background, text),
    "--page-link-color": readable(primary, background, text),
    "--page-border-radius": RADII[theme.radius] ?? RADII.rounded,
    "--page-font-family": FONT_STACKS[theme.font] ?? FONT_STACKS.noto_sans,
    "--page-block-spacing": SPACING[layout.spacing] ?? SPACING.normal,
    "--page-content-width": `${PAGE_WIDTHS[layout.width] ?? PAGE_WIDTHS.narrow}px`,
  };
}
