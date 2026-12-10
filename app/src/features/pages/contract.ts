/**
 * The host interfaces of the Pages editor (tololink-pages), as ToloLink implements them.
 *
 * `EditorHost` is the editor's existing per-page interface (apps/editor/src/host.ts in
 * tololink-pages). `PagesHost` is the wider interface the editor plugin needs for the pages
 * list, the template picker and plan limits. Both are copied here until the plugin package
 * ships its own types; then this file re-exports them instead.
 */

/** A tololink-pages page document (its shape is the editor's business). */
export type PageDocument = Record<string, unknown>;

export interface EditorSession {
  document: unknown;
  assets: Record<string, string>;
  page_url: string | null;
  branding: boolean;
  published_document?: unknown;
}

export interface PublishOutcome {
  url: string | null;
}

export interface UploadedAsset {
  asset_id: string;
  url: string;
}

export interface EditorHost {
  load(): Promise<EditorSession>;
  save(document: PageDocument): Promise<void>;
  publish(document: PageDocument): Promise<PublishOutcome>;
  upload?(file: File): Promise<UploadedAsset>;
}

export type PageState = 'draft' | 'published' | 'changed';

export interface PageSummary {
  id: string;
  title: string;
  slug: string;
  page_type: string;
  state: PageState;
  url: string;
  document: PageDocument;
  version: number;
  published_at: string | null;
  updated_at: string | null;
}

export interface PagesContext {
  /** Pages in the workspace (drafts included) and the plan's limit (null = unlimited). */
  used: number;
  limit: number | null;
  /** May remove "Made with ToloLink". */
  custom_branding: boolean;
  upload_max_bytes: number;
  /** Where pages are published, e.g. https://tolink.et/p/ */
  base_url: string;
  /** The signed-in member may create and edit pages. */
  can_edit: boolean;
}

export type SlugCheck =
  { slug: string; available: true } | { slug: string; available: false; reason: string };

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
  checkSlug(slug: string, pageId?: string): Promise<SlugCheck>;
  unpublish(id: string): Promise<PageSummary>;
  editorHost(id: string): EditorHost;
  /** The plan doesn't allow what the user tried: open ToloLink's plan page. */
  upgrade?(reason: string): void;
}
