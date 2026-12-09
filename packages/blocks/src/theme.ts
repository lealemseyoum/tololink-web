import { PAGE_WIDTHS } from "@tololink-pages/core";
import { FONT_STACKS } from "./fonts";
import type { Layout, Theme } from "./types";

export { PAGE_WIDTHS };

const RADII = { square: "0", soft: "6px", rounded: "12px", pill: "999px" } as const;
const SPACING = { compact: "0.75rem", normal: "1rem", relaxed: "1.5rem" } as const;

const HEX = /^#[0-9a-f]{6}$/i;

function colour(value: string, fallback: string): string {
  return HEX.test(value) ? value : fallback;
}

/** Black or white, whichever reads better on `hex` (WCAG relative luminance). */
export function onColour(hex: string): string {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Contrast against white is 1.05/(l+0.05); against black (l+0.05)/0.05.
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? "#ffffff" : "#000000";
}

/** CSS custom properties for a page; values are re-checked so a bad document can't inject CSS. */
export function themeVars(theme: Theme, layout: Layout): Record<string, string> {
  return {
    "--tp-primary": colour(theme.primary, "#0e7c66"),
    "--tp-on-primary": onColour(colour(theme.primary, "#0e7c66")),
    "--tp-bg": colour(theme.background, "#ffffff"),
    "--tp-text": colour(theme.text, "#1a1a1a"),
    "--tp-radius": RADII[theme.radius] ?? RADII.rounded,
    "--tp-font": FONT_STACKS[theme.font] ?? FONT_STACKS.noto_sans,
    "--tp-gap": SPACING[layout.spacing] ?? SPACING.normal,
    "--tp-width": `${PAGE_WIDTHS[layout.width] ?? PAGE_WIDTHS.narrow}px`,
  };
}
