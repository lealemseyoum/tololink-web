import { createHash } from "node:crypto";
import { PageView, type PageDocument, type RenderContext } from "@tololink-pages/blocks";
import css from "@tololink-pages/blocks/styles/pages.css?raw";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

/**
 * The only script on a published page: a view beacon on load, and a beacon for clicks on
 * elements marked data-track (phone, email, share, save contact). Button links need none:
 * they are short links, counted by cpplink. The text never changes, so its CSP hash is fixed.
 */
export const BEACON_SCRIPT =
  "(()=>{const d=document.body.dataset,b=d.beacon;if(!b||!navigator.sendBeacon)return;" +
  "const s=(a,k)=>navigator.sendBeacon(b,JSON.stringify({page:d.page,version:d.version,action:a,key:k||null}));" +
  's("view");document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-track]");' +
  "if(t)s(t.dataset.track,t.dataset.key)})})()";

/** For nginx: `script-src 'sha256-…'` on published pages. */
export const BEACON_SCRIPT_CSP_HASH = `'sha256-${createHash("sha256").update(BEACON_SCRIPT).digest("base64")}'`;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]!);
}

export interface PageMeta {
  pageId: string;
  version: number;
}

/** Renders a whole published page: head (SEO, Open Graph), inlined CSS, blocks, beacon. */
export async function renderPageHtml(doc: PageDocument, context: RenderContext, meta: PageMeta): Promise<string> {
  const app = createSSRApp({ render: () => h(PageView, { doc, context, mode: "publish" }) });
  const body = await renderToString(app);
  const seo = doc.seo;
  const ogImage = seo.og_image_asset_id ? context.assets[seo.og_image_asset_id] : undefined;
  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}">`,
    `<link rel="canonical" href="${escapeHtml(context.url)}">`,
    seo.noindex ? '<meta name="robots" content="noindex">' : "",
    '<meta property="og:type" content="website">',
    `<meta property="og:title" content="${escapeHtml(seo.title)}">`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}">`,
    `<meta property="og:url" content="${escapeHtml(context.url)}">`,
    ogImage ? `<meta property="og:image" content="${escapeHtml(ogImage)}">` : "",
    `<meta name="twitter:card" content="${ogImage ? "summary_large_image" : "summary"}">`,
    `<meta name="theme-color" content="${escapeHtml(doc.theme.background)}">`,
    `<style>${css}</style>`,
  ]
    .filter(Boolean)
    .join("\n");
  const beacon = context.beaconUrl ? ` data-beacon="${escapeHtml(context.beaconUrl)}"` : "";
  const script = context.beaconUrl ? `<script>${BEACON_SCRIPT}</script>` : "";
  return (
    `<!doctype html>\n<html lang="${escapeHtml(pageLanguage(doc))}">\n<head>\n${head}\n</head>\n` +
    `<body data-page="${escapeHtml(meta.pageId)}" data-version="${meta.version}"${beacon}>\n${body}\n${script}\n</body>\n</html>\n`
  );
}

/** Amharic pages get lang="am" (better fonts and screen readers); Ethiopic script in the title decides. */
function pageLanguage(doc: PageDocument): string {
  return /[ሀ-፿]/.test(doc.seo.title) ? "am" : "en";
}
