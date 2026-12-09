/** Document types come from @tololink-pages/core (zod schemas are the single source). */
export type { Block, Layout, PageDocument, Seo, Theme } from "@tololink-pages/core";
export { SCHEMA_VERSION } from "@tololink-pages/core";

/**
 * What rendering needs besides the document. For publishing, the host's inputs to `publish`
 * fill it; in the editor preview, the editor fills it.
 */
export interface RenderContext {
  /** Public URL of the page, e.g. https://tolink.et/p/abebe */
  url: string;
  /** Host-provided replacements for outbound links, keyed as extractLinks() keys them. */
  links: Record<string, string>;
  /** Public URLs of the host's stored images, keyed by asset id. */
  assets: Record<string, string>;
  /** Where published pages send view and action beacons; null for none. */
  beaconUrl: string | null;
  /** Show the "Made with ToloLink" footer. */
  branding: boolean;
  /** Fail instead of using an original URL when `links` has no entry for it. */
  requireLinks?: boolean;
}
