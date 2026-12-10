import type { Theme } from "./types";

/**
 * Fonts for published pages and the preview, self-hosted (no third-party requests). Each family
 * pairs a Latin variable font with its Ethiopic sibling; unicode-range means a browser only
 * downloads the Ethiopic file when the page has Ethiopic text.
 */
const LATIN =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";
const ETHIOPIC = "U+030E,U+1200-1399,U+2D80-2DDE,U+AB01-AB2E,U+1E7E0-1E7E6,U+1E7E8-1E7EB,U+1E7ED-1E7EE,U+1E7F0-1E7FE";

export type FontFamily = "TP Sans" | "TP Serif";

export interface FontFile {
  family: FontFamily;
  /** npm package that ships the file, under files/. */
  pkg: string;
  file: string;
  unicodeRange: string;
}

export const FONT_FILES: readonly FontFile[] = [
  { family: "TP Sans", pkg: "@fontsource-variable/noto-sans", file: "noto-sans-latin-wght-normal.woff2", unicodeRange: LATIN },
  { family: "TP Sans", pkg: "@fontsource-variable/noto-sans", file: "noto-sans-latin-ext-wght-normal.woff2", unicodeRange: LATIN_EXT },
  { family: "TP Sans", pkg: "@fontsource-variable/noto-sans-ethiopic", file: "noto-sans-ethiopic-ethiopic-wght-normal.woff2", unicodeRange: ETHIOPIC },
  { family: "TP Serif", pkg: "@fontsource-variable/noto-serif", file: "noto-serif-latin-wght-normal.woff2", unicodeRange: LATIN },
  { family: "TP Serif", pkg: "@fontsource-variable/noto-serif", file: "noto-serif-latin-ext-wght-normal.woff2", unicodeRange: LATIN_EXT },
  { family: "TP Serif", pkg: "@fontsource-variable/noto-serif-ethiopic", file: "noto-serif-ethiopic-ethiopic-wght-normal.woff2", unicodeRange: ETHIOPIC },
];

const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans Ethiopic", "Nyala", sans-serif';

export const FONT_STACKS: Record<Theme["font"], string> = {
  noto_sans: `"TP Sans", ${SYSTEM}`,
  noto_serif: `"TP Serif", Georgia, "Noto Serif Ethiopic", serif`,
  system: SYSTEM,
};

export function fontFamilyFor(font: Theme["font"]): FontFamily | null {
  return font === "noto_sans" ? "TP Sans" : font === "noto_serif" ? "TP Serif" : null;
}

/** @font-face rules for the given families; `url` maps a font file name to its public URL. */
export function fontFaceCss(families: readonly FontFamily[], url: (file: string) => string): string {
  return FONT_FILES.filter((f) => families.includes(f.family))
    .map(
      (f) =>
        `@font-face{font-family:"${f.family}";font-style:normal;font-display:swap;font-weight:100 900;` +
        `src:url("${url(f.file)}") format("woff2");unicode-range:${f.unicodeRange}}`,
    )
    .join("\n");
}
