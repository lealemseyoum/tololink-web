/** Document types come from @tololink-pages/core (zod schemas are the single source). */
export type { AssetRef, Block, Layout, PageDocument, Seo, Theme } from "@tololink-pages/core";
import type { AssetRef } from "@tololink-pages/core";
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
  /** The host's stored images, keyed by asset id: a URL, or a URL with size and resized copies. */
  assets: Record<string, AssetRef>;
  /** Where published pages send view and action beacons; null for none. */
  beaconUrl: string | null;
  /** Show the "Made with ToloLink" footer. */
  branding: boolean;
  /** Fail instead of using an original URL when `links` has no entry for it. */
  requireLinks?: boolean;
}
