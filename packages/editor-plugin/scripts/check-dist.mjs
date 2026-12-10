// Checks the library build against the promises made to host apps (docs/embedding.md):
// no bundled copy of Vue, Vue Router or Quasar, no global CSS, standalone type declarations.
import { existsSync, readdirSync, readFileSync } from "node:fs";

const problems = [];
const read = (f) => readFileSync(new URL(`../dist/${f}`, import.meta.url), "utf8");
for (const f of ["index.js", "index.d.ts", "style.css", "fonts.css"]) {
  if (!existsSync(new URL(`../dist/${f}`, import.meta.url))) problems.push(`dist/${f} is missing`);
}
if (!problems.length) {
  const js = readdirSync(new URL("../dist/", import.meta.url)).filter((f) => f.endsWith(".js")).map(read).join("\n");
  for (const peer of ["vue", "vue-router", "quasar"]) {
    if (!new RegExp(`from ["']${peer}["']`).test(js)) problems.push(`index.js doesn't import ${peer} (is it bundled?)`);
  }
  if (/\bcreateApp\(|\bcreateRouter\(/.test(js)) problems.push("index.js creates an app or a router");
  if (/["']quasar\/src\//.test(js)) problems.push("the JS imports Quasar's internals (quasar/src/...) instead of \"quasar\"");
  if (/__VUE_PROD_DEVTOOLS__|const version = "3\.\d+\.\d+"/.test(js)) problems.push("index.js looks like it bundles Vue");

  const types = read("index.d.ts");
  if (/^import .*@tololink-pages\//m.test(types)) problems.push("index.d.ts refers to a workspace package");
  if (/from ['"]\.\.?\//.test(types)) problems.push("index.d.ts refers to another file");

  // Every rule of style.css must be scoped: under .tlp-root, a Vue scoped attribute, or @font-face/@keyframes.
  const css = read("style.css").replace(/\/\*[\s\S]*?\*\//g, "");
  const selectors = [...css.matchAll(/(?:^|})\s*([^{}@][^{}]*)\{/g)].map((m) => m[1].trim());
  for (const sel of selectors) {
    for (const part of sel.split(",").map((s) => s.trim())) {
      if (/^(from|to|\d+%)$/.test(part)) continue; // keyframe steps
      if (part.includes(".tlp-root") || /\[data-v-[a-f0-9]+\]/.test(part)) continue;
      problems.push(`style.css has an unscoped selector: ${part}`);
    }
  }
  if (/(^|[\s,}])(:root|html|body)\s*[{,]/.test(css)) problems.push("style.css styles :root, html or body");
}
if (problems.length) {
  console.error(problems.map((p) => `check-dist: ${p}`).join("\n"));
  process.exit(1);
}
console.log("check-dist: ok");
