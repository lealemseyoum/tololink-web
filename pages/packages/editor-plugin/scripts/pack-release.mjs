// Lays out the installable package in ../../release/editor-plugin/: the built dist/, a
// package.json with only what a host needs (peer dependencies, exports to dist/) and the
// README, for a host outside tololink-web (`npm pack` it there). tololink-web's dashboard links
// the package from the repository instead. Run `pnpm build` first.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const here = new URL("../", import.meta.url);
const out = new URL("../../release/editor-plugin/", here);
const pkg = JSON.parse(readFileSync(new URL("package.json", here), "utf8"));
if (!existsSync(new URL("dist/index.js", here))) throw new Error("dist/ is missing: run pnpm build first");

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(new URL("dist/", here), new URL("dist/", out), { recursive: true, filter: (src) => !src.endsWith(".map") });
cpSync(new URL("README.md", here), new URL("README.md", out));

const manifest = {
  name: pkg.name,
  version: pkg.version,
  type: "module",
  description: pkg.description,
  license: pkg.license,
  repository: { type: "git", url: "git+https://github.com/lealemseyoum/tololink-web.git", directory: "pages/packages/editor-plugin" },
  sideEffects: pkg.sideEffects,
  exports: {
    ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
    "./style.css": "./dist/style.css",
    "./fonts.css": "./dist/fonts.css",
  },
  types: "./dist/index.d.ts",
  files: ["dist"],
  peerDependencies: pkg.peerDependencies,
};
writeFileSync(new URL("package.json", out), JSON.stringify(manifest, null, 2) + "\n");
console.log(`release/editor-plugin: ${pkg.name}@${pkg.version}`);
