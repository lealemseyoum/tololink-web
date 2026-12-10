import type { PageDocument, ValidationError } from "@tololink-pages/core";

/**
 * Where the editor's pages come from and go to. The editor only talks to this interface; the
 * implementation (browser storage today, src/hosts/local.ts) is swappable without touching it.
 */
export interface EditorHost {
  /** The document to edit plus what the editor needs to show it. Called on mount and on reload(). */
  load(): Promise<EditorSession>;
  /** Persist a draft. Reject with an Error to show its message. */
  save(document: PageDocument): Promise<void>;
  /** Make the document public. Only called with a document that passes validate(). */
  publish(document: PageDocument): Promise<PublishOutcome>;
  /** Store an image and return its asset id and public URL. Omit when the host has no uploads. */
  upload?(file: File): Promise<UploadedAsset>;
  /** Every edit, after it is applied; for autosave or a host-side "unsaved changes" warning. */
  onChange?(document: PageDocument, state: { valid: boolean; errors: ValidationError[]; dirty: boolean }): void;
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
