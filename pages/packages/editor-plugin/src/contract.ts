/**
 * The host contract: what an app that embeds the Pages editor implements. It has no imports, so
 * the published type declarations stand alone and a host can copy or re-export them.
 *
 * - `PagesHost`: the workspace's pages (list, create, rename, delete, slug check), the plan's
 *   limits, and an `EditorHost` per page. One per installed plugin.
 * - `EditorHost`: one open page (load, save, publish, upload). Unchanged from the standalone
 *   editor.
 *
 * The editor never talks to a server, a store or an auth library itself; everything goes
 * through these two interfaces. Reject a call with an `Error` to show its message to the user.
 */

/** A page document. Its shape is the editor's business (packages/core); hosts store it as JSON. */
export type PageDocument = Record<string, unknown>;

/** A problem in a document, as the editor's validation reports it. */
export interface DocumentError {
  /** Path in the document, e.g. ["blocks", 2, "props", "items", 0, "url"]. */
  path: (string | number)[];
  block_id?: string;
  message: string;
}

// ---- one page ---------------------------------------------------------------------------------

export interface EditorHost {
  /** The document to edit plus what the editor needs to show it. Called on mount and on reload(). */
  load(): Promise<EditorSession>;
  /** Persist a draft. Reject with an Error to show its message. */
  save(document: PageDocument): Promise<void>;
  /** Make the document public. Only called with a document that passes validation. */
  publish(document: PageDocument): Promise<PublishOutcome>;
  /** Store an image and return its asset id and public URL. Omit when the host has no uploads. */
  upload?(file: File): Promise<UploadedAsset>;
  /** Every edit, after it is applied; for autosave or a host-side "unsaved changes" warning. */
  onChange?(document: PageDocument, state: { valid: boolean; errors: DocumentError[]; dirty: boolean }): void;
}

export interface EditorSession {
  /** A page document of any schema version; the editor migrates it. */
  document: unknown;
  /** Public URLs of the host's images, keyed by asset id. */
  assets: Record<string, string>;
  /** The page's public address, shown in the toolbar; null before the first publish. */
  page_url: string | null;
  /** Show the "Made with ToloLink" footer in the preview. */
  branding: boolean;
  /**
   * The document as last published (any schema version), or null if the page was never
   * published. The editor compares it with the draft to show "Unpublished changes". Omit it
   * when the host doesn't track it; the editor then shows no publish state.
   */
  published_document?: unknown;
}

export interface PublishOutcome {
  /** The public URL, when the implementation knows one. */
  url: string | null;
}

export interface UploadedAsset {
  asset_id: string;
  url: string;
}

// ---- the workspace's pages --------------------------------------------------------------------

/** draft: never published; published: live and unchanged; changed: live, with unpublished changes. */
export type PageState = "draft" | "published" | "changed";

export interface PageSummary {
  id: string;
  /** The page's name in the pages list (the host's; the document has its own SEO title). */
  title: string;
  slug: string;
  page_type: string;
  state: PageState;
  /** Where the page is (or will be) published: `<base_url><slug>`. */
  url: string;
  /** The draft, for the thumbnail. */
  document: PageDocument;
  version: number;
  published_at: string | null;
  updated_at: string | null;
  /** Image URLs by asset id, for the thumbnail. Optional: without it images show as placeholders. */
  assets?: Record<string, string>;
  /** All-time views, when the host counts them; shown on the page's card. Omit to hide. */
  views?: number | null;
}

export interface PagesContext {
  /** Pages in the workspace (drafts included) and the plan's limit (null = unlimited). */
  used: number;
  limit: number | null;
  /** The plan may remove "Made with ToloLink". */
  custom_branding: boolean;
  /** Largest image upload, bytes. */
  upload_max_bytes: number;
  /** Where pages are published, slug appended, e.g. "https://tolink.et/p/". */
  base_url: string;
  /** The signed-in member may create, edit, publish and delete pages. */
  can_edit: boolean;
}

export type SlugCheck = { slug: string; available: true } | { slug: string; available: false; reason: string };

export interface NewPageInput {
  title: string;
  slug: string;
  /** Made by the editor from a template or a blank page type. */
  document: PageDocument;
}

export interface PagesHost {
  getContext(): Promise<PagesContext>;
  list(): Promise<PageSummary[]>;
  create(input: NewPageInput): Promise<PageSummary>;
  rename(id: string, changes: { title?: string; slug?: string }): Promise<PageSummary>;
  remove(id: string): Promise<void>;
  /** Whether `slug` is free; `pageId` is the page being renamed, whose own slug counts as free. */
  checkSlug(slug: string, pageId?: string): Promise<SlugCheck>;
  /** Take a published page offline (it stays as a draft). */
  unpublish(id: string): Promise<PageSummary>;
  editorHost(id: string): EditorHost;
  /** The plan doesn't allow what the user tried (`reason`, e.g. "pages.max"): open the host's plan page. */
  upgrade?(reason: string): void;
  /** Show a message the host's way. Default: a vue-sonner toast. */
  notify?(message: string, kind: "positive" | "negative" | "warning" | "info"): void;
  /**
   * A route to the host's analytics for a page (string path or a named route); adds an
   * "Analytics" item to the page's menu. Omit to hide it.
   */
  analyticsRoute?(id: string): string | { name: string; params?: Record<string, string> };
  /**
   * A QR code image of a published page's address (SVG for print, or PNG; `size` is the PNG's width in
   * pixels, `dark` the module colour as `#rrggbb`). Adds "QR code" to the page's menu. Omit to hide it.
   */
  qrCode?(id: string, options: QrCodeOptions): Promise<Blob>;
}

export interface QrCodeOptions {
  format: "svg" | "png";
  size?: number;
  dark?: string;
}
