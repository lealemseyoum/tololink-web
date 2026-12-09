/**
 * The page document: the one contract between the backend (authoritative, Pydantic),
 * the editor and the render worker.
 *
 * Hand-written for the scaffold. Once the tololink `pages` module exports its JSON
 * Schemas, these types are generated from them in CI (json-schema-to-typescript)
 * and this file only re-exports the generated ones.
 *
 * Only the backend knows older schema versions: it upgrades documents on read and
 * always sends the latest `schema_version` to the editor and the render worker.
 */

export const SCHEMA_VERSION = 1 as const;

export type Appearance = "light" | "dark";
export type ButtonStyle = "filled" | "outline" | "soft";
export type Radius = "square" | "rounded" | "pill";
export type FontId = "noto_sans" | "noto_serif";
export type PageWidth = "narrow" | "medium" | "wide";
export type Spacing = "compact" | "normal" | "relaxed";

export interface Theme {
  appearance: Appearance;
  /** Hex colours, validated by the backend. */
  primary: string;
  background: string;
  text: string;
  font: FontId;
  button: ButtonStyle;
  radius: Radius;
}

export interface Layout {
  width: PageWidth;
  spacing: Spacing;
}

export interface Seo {
  title: string;
  description: string;
  og_image_asset_id: string | null;
  noindex: boolean;
}

/** Settings a block may change on wider screens; each block declares which keys it accepts. */
export interface ResponsiveOverrides {
  wide?: Record<string, string | number | boolean>;
}

export interface Block<TProps = Record<string, unknown>> {
  /** Stable id, unique within the page (e.g. "b_7f3k"). */
  id: string;
  type: string;
  version: number;
  visible: boolean;
  props: TProps;
  style?: Record<string, string>;
  responsive?: ResponsiveOverrides;
}

export interface PageDocument {
  schema_version: typeof SCHEMA_VERSION;
  page_type: { id: string; version: number };
  template: { id: string; version: number } | null;
  settings: Record<string, unknown>;
  theme: Theme;
  layout: Layout;
  seo: Seo;
  blocks: Block[];
}

/**
 * What the render worker needs besides the document. The backend fills it at publish:
 * short URLs for every button (`links`), asset URLs, and the page's public address.
 */
export interface RenderContext {
  /** Canonical public URL, e.g. https://tolink.et/p/abebe */
  url: string;
  /** Button short links, keyed by `${blockId}` or `${blockId}/${itemId}`. */
  links: Record<string, string>;
  /** Public URLs of uploaded images, keyed by asset id. */
  assets: Record<string, string>;
  /** Beacon endpoint for views and non-link actions; null in the editor preview. */
  beaconUrl: string | null;
  /** Show the "Made with ToloLink" footer (plan capability `pages.remove_branding` off). */
  branding: boolean;
}
