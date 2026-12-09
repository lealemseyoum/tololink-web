import { fontFaceCss } from "@tololink-pages/blocks";
import sansEthiopic from "@fontsource-variable/noto-sans-ethiopic/files/noto-sans-ethiopic-ethiopic-wght-normal.woff2?url";
import sansLatinExt from "@fontsource-variable/noto-sans/files/noto-sans-latin-ext-wght-normal.woff2?url";
import sansLatin from "@fontsource-variable/noto-sans/files/noto-sans-latin-wght-normal.woff2?url";
import serifEthiopic from "@fontsource-variable/noto-serif-ethiopic/files/noto-serif-ethiopic-ethiopic-wght-normal.woff2?url";
import serifLatinExt from "@fontsource-variable/noto-serif/files/noto-serif-latin-ext-wght-normal.woff2?url";
import serifLatin from "@fontsource-variable/noto-serif/files/noto-serif-latin-wght-normal.woff2?url";

const URLS: Record<string, string> = {
  "noto-sans-latin-wght-normal.woff2": sansLatin,
  "noto-sans-latin-ext-wght-normal.woff2": sansLatinExt,
  "noto-sans-ethiopic-ethiopic-wght-normal.woff2": sansEthiopic,
  "noto-serif-latin-wght-normal.woff2": serifLatin,
  "noto-serif-latin-ext-wght-normal.woff2": serifLatinExt,
  "noto-serif-ethiopic-ethiopic-wght-normal.woff2": serifEthiopic,
};

/**
 * Registers the page fonts (the same files published pages use) for the preview. @font-face
 * rules have to live in the document, not the preview's shadow root, to apply inside it.
 */
export function installPageFonts(): void {
  const style = document.createElement("style");
  style.dataset["pagesFonts"] = "";
  style.textContent = fontFaceCss(["TP Sans", "TP Serif"], (file) => URLS[file]!);
  document.head.append(style);
}
