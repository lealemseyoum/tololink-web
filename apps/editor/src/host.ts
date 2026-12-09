import type { PageDocument, ValidationError } from "@tololink-pages/core";

/**
 * Everything the editor needs from whoever embeds it. The editor makes no network calls and
 * knows nothing about how it is embedded: a host passes an object implementing this interface
 * to mountEditor(). How that object talks to the host's backend (fetch, gRPC-web, a message
 * channel to a parent window, local storage...) is the host's business.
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
}

export interface PublishOutcome {
  url: string;
}

export interface UploadedAsset {
  asset_id: string;
  url: string;
}
