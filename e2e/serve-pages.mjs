// Publishes every fixture with the built renderer into a temp pages volume, then serves it the
// way deploy/nginx/pages-site.conf does (same routes, same CSP), so tests see real pages.
// Also records beacons. Usage: node e2e/serve-pages.mjs <port>
import { readFile, readdir, mkdtemp } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createEngine, PAGE_SCRIPT_CSP_HASH } from "../apps/renderer/dist/index.js";

const port = Number(process.argv[2] ?? 4174);
const base = `http://localhost:${port}/p/`;
const root = await mkdtemp(join(tmpdir(), "pages-e2e-"));
const engine = createEngine({ root, build: "e2e", sites: { test: { base_url: base } } });

const fixturesDir = resolve(import.meta.dirname, "../packages/fixtures/pages");
for (const file of await readdir(fixturesDir)) {
  const fx = JSON.parse(await readFile(join(fixturesDir, file), "utf8"));
  if (!fx.valid) continue;
  const slug = file.replace(/\.json$/, "");
  // Images come from this server, so the test doesn't depend on the network.
  const assets = Object.fromEntries(Object.keys(fx.context.assets).map((id) => [id, `${base}_test-assets/${id}.svg`]));
  await engine.publish({
    site: "test",
    slug,
    page_id: `pg_${slug.replace(/-/g, "_")}`,
    version: 1,
    document: fx.doc,
    links: fx.context.links,
    assets,
    options: { branding: fx.context.branding, beacon_url: `${base}_e` },
  });
}

const CSP = `default-src 'none'; script-src ${PAGE_SCRIPT_CSP_HASH}; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; connect-src 'self' https:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
const beacons = [];

const svg = (id) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><rect width="480" height="480" fill="#8ab"/><text x="50%" y="50%" font-size="48" text-anchor="middle" fill="#fff">${id}</text></svg>`;

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", base);
  const send = (status, type, body, headers = {}) => {
    res.writeHead(status, { "Content-Type": type, ...headers });
    res.end(body);
  };
  try {
    if (url.pathname === "/p/_e" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      beacons.push(JSON.parse(body));
      return send(204, "text/plain", "");
    }
    if (url.pathname === "/__beacons") return send(200, "application/json", JSON.stringify(beacons));
    let m = url.pathname.match(/^\/p\/_test-assets\/([a-z0-9_]+)\.svg$/i);
    if (m) return send(200, "image/svg+xml", svg(m[1]));
    m = url.pathname.match(/^\/p\/_assets\/(fonts\/[a-z0-9.-]+\.woff2)$/);
    if (m) return send(200, "font/woff2", await readFile(join(root, "assets", m[1])), { "Cache-Control": "public, max-age=31536000, immutable" });
    m = url.pathname.match(/^\/p\/_assets\/(pages\.[0-9a-f]{10}\.css)$/);
    if (m) return send(200, "text/css; charset=utf-8", await readFile(join(root, "assets", m[1])), { "Cache-Control": "public, max-age=31536000, immutable" });
    m = url.pathname.match(/^\/p\/([a-z0-9][a-z0-9_-]{1,62}[a-z0-9])\/?$/);
    if (m) return send(200, "text/html; charset=utf-8", await readFile(join(root, "sites", "test", m[1], "index.html")), { "Content-Security-Policy": CSP });
    m = url.pathname.match(/^\/p\/([a-z0-9][a-z0-9_-]{1,62}[a-z0-9])\/contact\.vcf$/);
    if (m) return send(200, "text/vcard; charset=utf-8", await readFile(join(root, "sites", "test", m[1], "contact.vcf")));
    send(404, "text/plain", "not found");
  } catch {
    send(404, "text/plain", "not found");
  }
}).listen(port, () => console.log(`pages on ${base}`));
