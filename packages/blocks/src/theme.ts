import type { Layout, Theme } from "./types";

/** Page widths in px (design tokens; see styles/pages.css for breakpoints). */
export const PAGE_WIDTHS = { narrow: 480, medium: 768, wide: 1120 } as const;

const RADII = { square: "0", rounded: "12px", pill: "999px" } as const;
const FONTS = {
  noto_sans: '"Noto Sans", "Noto Sans Ethiopic", system-ui, sans-serif',
  noto_serif: '"Noto Serif", "Noto Serif Ethiopic", Georgia, serif',
} as const;
const SPACING = { compact: "0.75rem", normal: "1rem", relaxed: "1.5rem" } as const;

const HEX = /^#[0-9a-f]{6}$/i;

function colour(value: string, fallback: string): string {
  return HEX.test(value) ? value : fallback;
}

/** CSS custom properties for a page; values are re-checked so a bad document can't inject CSS. */
export function themeVars(theme: Theme, layout: Layout): Record<string, string> {
  return {
    "--tp-primary": colour(theme.primary, "#0e7c66"),
    "--tp-bg": colour(theme.background, "#ffffff"),
    "--tp-text": colour(theme.text, "#1a1a1a"),
    "--tp-radius": RADII[theme.radius] ?? RADII.rounded,
    "--tp-font": FONTS[theme.font] ?? FONTS.noto_sans,
    "--tp-gap": SPACING[layout.spacing] ?? SPACING.normal,
    "--tp-width": `${PAGE_WIDTHS[layout.width] ?? PAGE_WIDTHS.narrow}px`,
  };
}
