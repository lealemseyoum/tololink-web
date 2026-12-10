import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { quasar, transformAssetUrls } from "@quasar/vite-plugin";
import vue from "@vitejs/plugin-vue";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { FONT_FILES, fontFaceCss } from "../blocks/src/fonts.ts";

/**
 * Library build: dist/index.js (ESM), dist/style.css (the editor's CSS, scoped under .tlp-root)
 * and dist/fonts.css + dist/fonts/ (the page fonts for the preview). Types are bundled by
 * scripts/build-types.mjs. Vue, Vue Router and Quasar are the host's (peer dependencies);
 * everything else (core, blocks, tiptap, vue-draggable-plus, zod) is bundled.
 */
const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string; peerDependencies: Record<string, string> };
const peers = Object.keys(pkg.peerDependencies);
const external = (id: string) => peers.some((p) => id === p || id.startsWith(`${p}/`));

/** Emits fonts.css with @font-face rules pointing at fonts/<file>, and copies the font files. */
function pageFonts(): Plugin {
  const require = createRequire(import.meta.url);
  return {
    name: "tololink-pages-fonts",
    apply: "build",
    generateBundle() {
      for (const f of FONT_FILES) {
        const path = require.resolve(`${f.pkg}/files/${f.file}`);
        this.emitFile({ type: "asset", fileName: `fonts/${f.file}`, source: readFileSync(path) });
      }
      const header = "/* Page fonts for the editor's preview (Noto Sans / Serif, Latin and Ethiopic). Import once in the host app. */\n";
      this.emitFile({ type: "asset", fileName: "fonts.css", source: header + fontFaceCss(["TP Sans", "TP Serif"], (file) => `./fonts/${file}`) + "\n" });
    },
  };
}

/**
 * Quasar's Vite plugin turns `<q-btn>` into deep imports (quasar/src/components/btn/QBtn.js) in
 * production builds. In a library that would bind the host to Quasar's file layout and, through
 * dependency pre-bundling, could load a second copy of Quasar's internals. Import the same names
 * from "quasar" instead, which resolves to the host's Quasar.
 */
function quasarRootImports(): Plugin {
  const deep = /import\s+([\w$]+)\s+from\s*"quasar\/src\/[^"]*\/([\w-]+)\.js";?/g;
  const exportName = (file: string) => file.replace(/-(\w)/g, (_m, c: string) => c.toUpperCase());
  return {
    name: "tololink-pages-quasar-root-imports",
    apply: "build",
    renderChunk(code) {
      if (!code.includes('"quasar/src/')) return null;
      return { code: code.replace(deep, (_m, local: string, file: string) => `import { ${exportName(file)} as ${local} } from "quasar";`), map: null };
    },
  };
}

export default defineConfig({
  plugins: [vue({ template: { transformAssetUrls } }), quasar(), pageFonts(), quasarRootImports()],
  define: { __PAGES_VERSION__: JSON.stringify(pkg.version) },
  build: {
    target: "es2022",
    sourcemap: true,
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: { entry: "src/index.ts", formats: ["es"], fileName: () => "index.js", cssFileName: "style" },
    rollupOptions: { external },
  },
  test: { environment: "happy-dom" },
});
