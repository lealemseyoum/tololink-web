import { createHash } from "node:crypto";
import { isHttpUrl } from "@tololink-pages/core";
import { assetUrl, effectiveBackground, fontFaceCss, fontFamilyFor, FONT_FILES, imageAttrs, PageView, type PageDocument, type RenderContext } from "@tololink-pages/blocks";
import css from "@tololink-pages/blocks/styles/pages.css?raw";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

/** Drops comments and blank lines from pages.css: its comments are documentation, not page weight. */
export function stripCssComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*\n/g, "\n").trim();
}
export const PAGE_CSS = stripCssComments(css);

/**
 * The only script on a published page. It opens the share sheet for [data-share] buttons
 * (copying the address where Web Share isn't available), and, when the host gave a beacon
 * URL, sends a view beacon on load and an action beacon for [data-track] elements (phone,
 * email, share, save contact), with document.referrer so the host can tell where visitors came
 * from. Outbound links need no script. The text never changes, so
 * its CSP hash is fixed.
 */
export const PAGE_SCRIPT =
  "(()=>{const d=document.body.dataset,b=d.beacon,s=(a,k)=>{if(b&&navigator.sendBeacon)" +
  "navigator.sendBeacon(b,JSON.stringify({page_id:d.page,version:Number(d.version),action:a,key:k||null,ref:document.referrer}))};" +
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
  /** Public URL of the shared assets directory (fonts), ending in "/". */
  assetsUrl?: string;
  /**
   * Published names of the shared files (installAssets). With a stylesheet in it, the page
   * links the shared, cached pages.<hash>.css; without one, the CSS is inlined.
   */
  assetManifest?: Record<string, string>;
  /** Inline the CSS even when a shared stylesheet exists: for a page saved or sent as one file. */
  standalone?: boolean;
  /** The renderer build, recorded in the page so anyone can tell which release rendered it. */
  build?: string;
  /** og:site_name, e.g. "ToloLink". */
  siteName?: string;
  /** The site's icon (absolute http(s) URL); pages without one get no icon link. */
  faviconUrl?: string;
}

/** Link-in-bio pages and business cards are about a person or business; the rest are websites. */
const PROFILE_PAGE_TYPES = new Set(["link_in_bio", "business_card"]);
const OG_LOCALES: Record<string, string> = { am: "am_ET", en: "en_US" };

/** Renders a whole published page: head (SEO, Open Graph), inlined CSS, blocks, beacon. */
export async function renderPageHtml(doc: PageDocument, context: RenderContext, meta: PageMeta): Promise<string> {
  const app = createSSRApp({ render: () => h(PageView, { doc, context, mode: "publish" }) });
  // Vue's fragment and v-if markers only matter for hydration, which published pages never do.
  let body = (await renderToString(app)).replace(/<!--(?:\[|\]|)-->/g, "");
  if (meta.vcardFileName) {
    body = body.replace(/(href="[^"]*\/contact\.vcf") download(?=[ >])/, `$1 download="${escapeHtml(meta.vcardFileName)}"`);
  }
  const seo = doc.seo;
  const og = seo.og_image_asset_id ? imageAttrs({ ...context, mode: "publish", pageWidth: 1200, headingLevels: {} }, seo.og_image_asset_id, 1200) : undefined;
  const family = fontFamilyFor(doc.theme.font);
  const fontUrl = (file: string) => (meta.assetsUrl ?? "/_assets/") + (meta.assetManifest?.[file] ?? `fonts/${file}`);
  const assetsUrl = meta.assetsUrl ?? "/_assets/";
  const sharedCss = meta.standalone ? undefined : meta.assetManifest?.["pages.css"];
  const fonts = family && !sharedCss ? fontFaceCss([family], fontUrl) : "";
  const latinFont = family ? FONT_FILES.find((f) => f.family === family) : undefined;
  const head = [
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(seo.title)}</title>`,
    meta.build ? `<meta name="generator" content="ToloLink Pages ${escapeHtml(meta.build)}; schema ${doc.schema_version}">` : "",
    seo.description ? `<meta name="description" content="${escapeHtml(seo.description)}">` : "",
    `<link rel="canonical" href="${escapeHtml(context.url)}">`,
    `<meta name="robots" content="${seo.noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large"}">`,
    meta.faviconUrl && isHttpUrl(meta.faviconUrl) ? `<link rel="icon" href="${escapeHtml(meta.faviconUrl)}">` : "",
    `<meta property="og:type" content="${PROFILE_PAGE_TYPES.has(doc.page_type.id) ? "profile" : "website"}">`,
    meta.siteName ? `<meta property="og:site_name" content="${escapeHtml(meta.siteName)}">` : "",
    `<meta property="og:title" content="${escapeHtml(seo.title)}">`,
    seo.description ? `<meta property="og:description" content="${escapeHtml(seo.description)}">` : "",
    `<meta property="og:url" content="${escapeHtml(context.url)}">`,
    `<meta property="og:locale" content="${OG_LOCALES[pageLanguage(doc)]}">`,
    og ? `<meta property="og:image" content="${escapeHtml(og.src)}">` : "",
    og?.width ? `<meta property="og:image:width" content="${og.width}">` : "",
    og?.height ? `<meta property="og:image:height" content="${og.height}">` : "",
    og ? `<meta property="og:image:alt" content="${escapeHtml(seo.title)}">` : "",
    // X reads og:title, og:description and og:image itself; only the card type is its own.
    `<meta name="twitter:card" content="${og ? "summary_large_image" : "summary"}">`,
    `<meta name="theme-color" content="${escapeHtml(effectiveBackground(doc.theme))}">`,
    latinFont ? `<link rel="preload" href="${escapeHtml(fontUrl(latinFont.file))}" as="font" type="font/woff2" crossorigin>` : "",
    structuredData(doc, context),
    sharedCss ? `<link rel="stylesheet" href="${escapeHtml(assetsUrl + sharedCss)}">` : "",
    fonts ? `<style>${fonts}</style>` : "",
    sharedCss ? "" : `<style>${PAGE_CSS}</style>`,
  ]
    .filter(Boolean)
    .join("\n");
  const beaconUrl = isHttpUrl(context.beaconUrl) ? context.beaconUrl : null;
  const beacon = beaconUrl ? ` data-beacon="${escapeHtml(beaconUrl)}"` : "";
  const needsScript = Boolean(beaconUrl) || body.includes("data-share");
  const script = needsScript ? `<script>${PAGE_SCRIPT}</script>` : "";
  return (
    `<!doctype html>\n<html lang="${escapeHtml(pageLanguage(doc))}">\n<head>\n${head}\n</head>\n` +
    `<body class="pages-body" data-page="${escapeHtml(meta.pageId)}" data-version="${meta.version}"${beacon}>\n${body}\n${script}\n</body>\n</html>\n`
  );
}

/**
 * The page's language: seo.language when the author chose one, otherwise Amharic when the
 * title has Ethiopic script, else English. lang="am" gives better fonts and screen readers.
 */
export function pageLanguage(doc: PageDocument): "en" | "am" {
  const chosen = doc.seo.language;
  if (chosen === "en" || chosen === "am") return chosen;
  return /[ሀ-፿]/.test(doc.seo.title) ? "am" : "en";
}

/**
 * schema.org data for search engines: a ProfilePage about the person on the page, with their
 * contact details and social profiles. A data block, not a script, so CSP doesn't apply.
 */
export function structuredData(doc: PageDocument, context: RenderContext): string {
  const find = (type: string) => doc.blocks.find((b) => b.visible && b.type === type);
  const block = (type: string) => find(type)?.props as Record<string, unknown> | undefined;
  const profile = block("profile");
  if (!profile || typeof profile["name"] !== "string") return "";
  const contact = block("contact");
  const social = block("social");
  const person: Record<string, unknown> = { "@type": "Person", name: profile["name"] };
  if (profile["job_title"]) person["jobTitle"] = profile["job_title"];
  if (profile["company"]) person["worksFor"] = { "@type": "Organization", name: profile["company"] };
  if (profile["bio"]) person["description"] = profile["bio"];
  const image = assetUrl(context, profile["avatar_asset_id"] as string | null | undefined);
  if (image) person["image"] = image;
  if (contact?.["phone"]) person["telephone"] = contact["phone"];
  if (contact?.["email"]) person["email"] = contact["email"];
  if (contact?.["address"]) person["address"] = contact["address"];
  // Profiles as the page links them: the host's replacement when it gave one.
  const socialBlock = find("social");
  const sameAs = ((social?.["items"] as { id?: unknown; url?: unknown; visible?: unknown }[] | undefined) ?? [])
    .filter((i) => i.visible !== false && typeof i.url === "string")
    .map((i) => {
      const replaced = context.links[`${socialBlock!.id}/${String(i.id)}`];
      return isHttpUrl(replaced) ? replaced : (i.url as string);
    })
    .filter(isHttpUrl);
  if (sameAs.length) person["sameAs"] = sameAs;
  const data = { "@context": "https://schema.org", "@type": "ProfilePage", url: context.url, mainEntity: person };
  // "<" escaped so the text can never close the element.
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}
