import {
  AssetId,
  AssetRef,
  buildVCard,
  HttpUrl,
  createFromTemplate,
  extractLinks,
  getCatalog,
  migrate,
  MigrationError,
  validate,
  vcardFileName,
  type Catalog,
  type PageDocument,
  type PageLink,
  type ValidationError,
  type ValidationResult,
  type VCardPhoto,
} from "@tololink-pages/core";
import { MissingLinkError } from "@tololink-pages/blocks";
import { z } from "zod";
import { publishFiles, unpublishFiles } from "./files";
import { installAssets, type AssetManifest } from "./assets";
import { renderPageHtml } from "./html";

/** Where a site's pages are served; configured by whoever deploys Pages, not by the host per call. */
export interface SiteConfig {
  /** Public base URL, slug appended: "https://tolink.et/p/" */
  base_url: string;
  /** Public URL of <root>/assets/ (stylesheet, fonts); default base_url + "_assets/". */
  assets_url?: string;
  /** og:site_name on every page, e.g. "ToloLink". */
  name?: string;
  /** Icon for every page (absolute http(s) URL). */
  favicon_url?: string;
}

export interface EngineConfig {
  /** The pages volume. */
  root: string;
  /** Identifies this renderer release; pages rendered by an older build can be republished. */
  build: string;
  sites: Record<string, SiteConfig>;
}

export interface PublishInput {
  site: string;
  slug: string;
  page_id: string;
  version: number;
  /** A page document of any schema version; it is migrated and validated first. */
  document: unknown;
  /** Replacements for outbound links, keyed as extractLinks keys them. */
  links?: Record<string, string>;
  /** The host's images, keyed by asset id: a URL, or { url, width, height, variants } for srcset. */
  assets?: Record<string, AssetRef>;
  options?: {
    branding?: boolean;
    beacon_url?: string | null;
    /** Fail if any outbound link has no entry in `links`. */
    require_links?: boolean;
    /** Embedded in contact.vcf for business cards. */
    vcard_photo?: VCardPhoto;
    /**
     * Inline the stylesheet instead of linking the shared one, so index.html works as a
     * single file (exports). Fonts still load from assets_url.
     */
    standalone?: boolean;
  };
}

export interface PublishResult {
  url: string;
  build: string;
  files: string[];
}

export type PublishErrorCode = "unknown_site" | "invalid_document" | "invalid_input" | "missing_link";

export class PublishError extends Error {
  constructor(
    readonly code: PublishErrorCode,
    message: string,
    readonly errors: ValidationError[] = [],
  ) {
    super(message);
  }
}

const SLUG = /^[a-z0-9](?:[a-z0-9_-]{1,62}[a-z0-9])$/;

/**
 * Everything the host passes besides the document. It is untrusted like the document: every
 * URL must be absolute http(s), so javascript:, data: and the like are refused before
 * rendering, not just filtered out of the page.
 */
const PublishExtras = z.object({
  links: z.record(z.string().max(200), HttpUrl).optional(),
  assets: z.record(AssetId, AssetRef).optional(),
  options: z
    .object({
      branding: z.boolean().optional(),
      beacon_url: HttpUrl.nullable().optional(),
      require_links: z.boolean().optional(),
      standalone: z.boolean().optional(),
      vcard_photo: z
        .object({ type: z.enum(["JPEG", "PNG"]), base64: z.string().max(1_000_000).regex(/^[A-Za-z0-9+/=]*$/) })
        .optional(),
    })
    .optional(),
});

function checkedExtras(input: PublishInput): z.infer<typeof PublishExtras> {
  const parsed = PublishExtras.safeParse({ links: input.links, assets: input.assets, options: input.options });
  if (parsed.success) return parsed.data;
  const errors = parsed.error.issues.map((issue) => ({
    path: issue.path.map((p) => (typeof p === "symbol" ? String(p) : p)),
    message: issue.message,
  }));
  throw new PublishError("invalid_input", "the publish input is not valid", errors);
}

/**
 * The whole contract as plain functions. Transports (CLI now; HTTP or gRPC later) call these
 * and only translate inputs and errors.
 */
export interface Engine {
  getCatalog(): Catalog;
  createFromTemplate(templateId: string): PageDocument;
  validate(document: unknown): ValidationResult;
  migrate(document: unknown): Record<string, unknown>;
  extractLinks(document: unknown): PageLink[];
  publish(input: PublishInput): Promise<PublishResult>;
  unpublish(input: { site: string; slug: string }): Promise<void>;
}

export function createEngine(config: EngineConfig): Engine {
  const site = (name: string): SiteConfig => {
    const s = config.sites[name];
    if (!s) throw new PublishError("unknown_site", `unknown site ${name}`);
    return s;
  };
  let assetsReady: Promise<AssetManifest> | null = null;
  const ensureAssets = () => (assetsReady ??= installAssets(config.root).catch((err) => {
    assetsReady = null;
    throw err;
  }));
  const migrateAndValidate = (document: unknown): ValidationResult => {
    try {
      return validate(migrate(document));
    } catch (err) {
      if (err instanceof MigrationError) return { ok: false, errors: [{ path: ["schema_version"], message: err.message }] };
      throw err;
    }
  };
  const checked = (document: unknown): PageDocument => {
    const result = migrateAndValidate(document);
    if (!result.ok) throw new PublishError("invalid_document", "the page document is not valid", result.errors);
    return result.doc;
  };

  return {
    getCatalog,
    createFromTemplate: (templateId) => createFromTemplate(templateId),
    validate: migrateAndValidate,
    migrate,
    extractLinks: (document) => extractLinks(checked(document)),

    async publish(input) {
      const target = site(input.site);
      if (!SLUG.test(input.slug)) throw new PublishError("invalid_document", `invalid slug ${input.slug}`);
      const doc = checked(input.document);
      const extras = checkedExtras(input);
      const url = target.base_url + input.slug;
      const vcard = buildVCard(doc, extras.options?.vcard_photo);
      const manifest = await ensureAssets();
      let html: string;
      try {
        html = await renderPageHtml(
          doc,
          {
            url,
            links: extras.links ?? {},
            assets: extras.assets ?? {},
            beaconUrl: extras.options?.beacon_url ?? null,
            branding: extras.options?.branding ?? true,
            requireLinks: extras.options?.require_links ?? false,
          },
          {
            pageId: input.page_id,
            version: input.version,
            assetsUrl: target.assets_url ?? `${target.base_url}_assets/`,
            assetManifest: manifest,
            standalone: extras.options?.standalone ?? false,
            build: config.build,
            ...(target.name ? { siteName: target.name } : {}),
            ...(target.favicon_url ? { faviconUrl: target.favicon_url } : {}),
            ...(vcard ? { vcardFileName: vcardFileName(doc) } : {}),
          },
        );
      } catch (err) {
        if (err instanceof MissingLinkError) throw new PublishError("missing_link", err.message);
        throw err;
      }
      const files: Record<string, string> = { "index.html": html };
      if (vcard) files["contact.vcf"] = vcard;
      await publishFiles(
        { root: config.root, pageId: input.page_id, version: input.version, build: config.build, site: input.site, slug: input.slug },
        files,
      );
      return { url, build: config.build, files: Object.keys(files) };
    },

    async unpublish({ site: name, slug }) {
      site(name);
      await unpublishFiles(config.root, name, slug);
    },
  };
}
