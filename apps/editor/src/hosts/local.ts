import { createFromTemplate, type PageDocument } from "@tololink-pages/core";
import type { EditorHost, EditorSession } from "../host";

/**
 * A host for development and demos: keeps the document and uploaded images in localStorage,
 * and "publishing" just reports the page as published. Used when the editor is opened
 * without a host API in its URL.
 */
export function createLocalHost(options: { templateId: string; storage?: Storage; key?: string }): EditorHost & { reset(templateId: string): void } {
  const storage = options.storage ?? window.localStorage;
  const key = options.key ?? "tololink-pages:dev";

  const read = (): { document: unknown; assets: Record<string, string>; published: boolean } | null => {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  };
  const write = (value: { document: unknown; assets: Record<string, string>; published: boolean }) => storage.setItem(key, JSON.stringify(value));

  function ensure() {
    const current = read();
    if (current) return current;
    const fresh = { document: createFromTemplate(options.templateId), assets: {}, published: false };
    write(fresh);
    return fresh;
  }

  return {
    async load(): Promise<EditorSession> {
      const state = ensure();
      return { document: state.document, assets: state.assets, page_url: state.published ? "https://example.com/p/demo" : null, branding: true };
    },
    async save(document: PageDocument) {
      write({ ...ensure(), document });
    },
    async publish(document: PageDocument) {
      write({ ...ensure(), document, published: true });
      return { url: "https://example.com/p/demo" };
    },
    async upload(file: File) {
      if (file.size > 2_000_000) throw new Error("Images in the local demo must be under 2 MB.");
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      const state = ensure();
      const asset_id = `local_${Date.now().toString(36)}`;
      write({ ...state, assets: { ...state.assets, [asset_id]: url } });
      return { asset_id, url };
    },
    reset(templateId: string) {
      write({ document: createFromTemplate(templateId), assets: {}, published: false });
    },
  };
}
