import { FONT_FILES, fontFaceCss, type FontFamily } from "@tololink-pages/blocks";
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PAGE_CSS } from "./html";

/**
 * Maps a shared file's plain name to its published path under <root>/assets/, which carries a
 * content hash: "noto-sans-latin-wght-normal.woff2" -> "fonts/noto-sans-latin-wght-normal.<hash>.woff2",
 * "pages.css" -> "pages.<hash>.css".
 */
export type AssetManifest = Record<string, string>;

/** The manifest key of the shared stylesheet. */
export const STYLESHEET = "pages.css";

const hashOf = (content: string | Buffer) => createHash("sha256").update(content).digest("hex").slice(0, 10);

/** Writes a file unless it is already there. Names carry content hashes, so an existing file is the same file. */
async function writeOnce(target: string, content: string | Buffer): Promise<void> {
  const exists = await stat(target).then(
    () => true,
    () => false,
  );
  if (!exists) await writeFile(target, content);
}

/**
 * The shared stylesheet: every @font-face rule (font URLs relative to the stylesheet, so it
 * works at any assets_url) and pages.css, minified. A browser only downloads the fonts a page
 * actually uses.
 */
export function sharedStylesheet(fontPaths: AssetManifest): string {
  const families = [...new Set(FONT_FILES.map((f) => f.family))] as FontFamily[];
  return `${fontFaceCss(families, (file) => fontPaths[file] ?? `fonts/${file}`)}\n${minifyCss(PAGE_CSS)}\n`;
}

/** Whitespace-only minification: safe for any CSS (it never touches selectors' meaning). */
export function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s+/g, " ")
    .replace(/\s*([{};])\s*/g, "$1")
    .replace(/;}/g, "}")
    .trim();
}

/**
 * Files every published page may use, shared by all pages:
 *
 *   <root>/assets/pages.<hash>.css             the stylesheet (fonts and pages.css)
 *   <root>/assets/fonts/<name>.<hash>.woff2    the fonts
 *
 * The hash changes with the content, so the web server caches them for good. Files are never
 * deleted: a page keeps the exact stylesheet it was rendered with until it is republished.
 * The web server serves <root>/assets/ at each site's assets_url (deploy/nginx).
 */
export async function installAssets(root: string): Promise<AssetManifest> {
  const require = createRequire(import.meta.url);
  const dir = join(root, "assets", "fonts");
  await mkdir(dir, { recursive: true });
  const manifest: AssetManifest = {};
  for (const font of FONT_FILES) {
    const content = await readFile(require.resolve(`${font.pkg}/files/${font.file}`));
    const name = font.file.replace(/\.woff2$/, `.${hashOf(content)}.woff2`);
    await writeOnce(join(dir, name), content);
    manifest[font.file] = `fonts/${name}`;
  }
  const css = sharedStylesheet(manifest);
  const cssName = `pages.${hashOf(css)}.css`;
  await writeOnce(join(root, "assets", cssName), css);
  manifest[STYLESHEET] = cssName;
  return manifest;
}
