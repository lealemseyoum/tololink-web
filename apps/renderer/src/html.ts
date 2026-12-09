import { createHash } from "node:crypto";
import { PageView, type PageDocument, type RenderContext } from "@tololink-pages/blocks";
import css from "@tololink-pages/blocks/styles/pages.css?raw";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

/**
 * The only script on a published page. It opens the share sheet for [data-share] buttons
 * (copying the address where Web Share isn't available), and, when the host gave a beacon
 * URL, sends a view beacon on load and an action beacon for [data-track] elements (phone,
 * email, share, save contact). Outbound links need no script. The text never changes, so
 * its CSP hash is fixed.
 */
export const PAGE_SCRIPT =
  "(()=>{const d=document.body.dataset,b=d.beacon,s=(a,k)=>{if(b&&navigator.sendBeacon)" +
  "navigator.sendBeacon(b,JSON.stringify({page_id:d.page,version:Number(d.version),action:a,key:k||null}))};" +
  's("view");document.addEventListener("click",e=>{const t=e.target.closest&&e.target.closest("[data-track]");' +
  "if(!t)return;s(t.dataset.track,t.dataset.key);if(t.hasAttribute(\"data-share\")){const u=location.href.split(\"#\")[0];" +
  "if(navigator.share)navigator.share({title:document.title,url:u}).catch(()=>{});" +
  "else if(navigator.clipboard)navigator.clipboard.writeText(u).then(()=>{t.dataset.copied=\"\"})}})})()";

/** For the web server: `script-src 'sha256-…'` on published pages. */
export const PAGE_SCRIPT_CSP_HASH = `'sha256-${createHash("sha256").update(PAGE_SCRIPT).digest("base64")}'`;

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]!);
}

export interface PageMeta {
  pageId: string;
  version: number;
  /** File name offered for contact.vcf downloads. */
  vcardFileName?: string;
}

/** Renders a whole published page: head (SEO, Open Graph), inlined CSS, blocks, beacon. */
export async function renderPageHtml(doc: PageDocument, context: RenderContext, meta: PageMeta): Promise<string> {
  const app = createSSRApp({ render: () => h(PageView, { doc, context, mode: "publish" }) });
  let body = await renderToString(app);
  if (meta.vcardFileName) {
    body = body.replace('href="contact.vcf" download', `href="contact.vcf" download="${escapeHtml(meta.vcardFileName)}"`);
  }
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
  const needsScript = Boolean(context.beaconUrl) || body.includes("data-share");
  const script = needsScript ? `<script>${PAGE_SCRIPT}</script>` : "";
  return (
    `<!doctype html>\n<html lang="${escapeHtml(pageLanguage(doc))}">\n<head>\n${head}\n</head>\n` +
    `<body data-page="${escapeHtml(meta.pageId)}" data-version="${meta.version}"${beacon}>\n${body}\n${script}\n</body>\n</html>\n`
  );
}

/** Amharic pages get lang="am" (better fonts and screen readers); Ethiopic script in the title decides. */
function pageLanguage(doc: PageDocument): string {
  return /[ሀ-፿]/.test(doc.seo.title) ? "am" : "en";
}
