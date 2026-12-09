import { FONT_FILES } from "@tololink-pages/blocks";
import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

/** Maps a font's package file name to its published name, which carries a content hash. */
export type AssetManifest = Record<string, string>;

/**
 * Files every published page may use, shared by all pages: <root>/assets/fonts/<name>.<hash>.woff2.
 * The hash changes with the content, so the web server can cache them for good. The web
 * server serves <root>/assets/ at each site's assets_url (deploy/nginx).
 */
export async function installAssets(root: string): Promise<AssetManifest> {
  const require = createRequire(import.meta.url);
  const dir = join(root, "assets", "fonts");
  await mkdir(dir, { recursive: true });
  const manifest: AssetManifest = {};
  for (const font of FONT_FILES) {
    const content = await readFile(require.resolve(`${font.pkg}/files/${font.file}`));
    const hash = createHash("sha256").update(content).digest("hex").slice(0, 10);
    const name = font.file.replace(/\.woff2$/, `.${hash}.woff2`);
    const target = join(dir, name);
    const exists = await stat(target).then(
      () => true,
      () => false,
    );
    if (!exists) await writeFile(target, content);
    manifest[font.file] = `fonts/${name}`;
  }
  return manifest;
}
