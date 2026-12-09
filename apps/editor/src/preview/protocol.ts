import type { PageDocument, RenderContext } from "@tololink-pages/blocks";

/**
 * The editor talks to the preview iframe only through postMessage. The iframe is sandboxed
 * without allow-same-origin, so page content can never reach the editor's session or API.
 */
export interface PreviewMessage {
  type: "tololink-pages:render";
  doc: PageDocument;
  context: RenderContext;
}

export function isPreviewMessage(data: unknown): data is PreviewMessage {
  return typeof data === "object" && data !== null && (data as { type?: unknown }).type === "tololink-pages:render";
}
