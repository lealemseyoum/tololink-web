import { createFromTemplate, newId, type PageDocument } from "@tololink-pages/core";
import type { EditorHost } from "../host";

/**
 * Keeps pages and images in the browser (localStorage). It makes the editor usable on its own
 * and in development; a deployment that stores pages elsewhere supplies its own EditorHost.
 */
export interface LocalPageSummary {
  id: string;
  title: string;
  page_type: string;
  updated_at: string;
}

interface Stored {
  document: unknown;
  assets: Record<string, string>;
  updated_at: string;
}

const PREFIX = "tololink-pages:page:";

export function createLocalStore(storage: Storage = window.localStorage) {
  const read = (id: string): Stored | null => {
    const raw = storage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as Stored) : null;
  };
  const write = (id: string, value: Stored) => storage.setItem(PREFIX + id, JSON.stringify(value));

  function list(): LocalPageSummary[] {
    const out: LocalPageSummary[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(PREFIX)) continue;
      const id = key.slice(PREFIX.length);
      const stored = read(id);
      const doc = stored?.document as Partial<PageDocument> | undefined;
      if (stored) out.push({ id, title: doc?.seo?.title ?? "Untitled page", page_type: doc?.page_type?.id ?? "", updated_at: stored.updated_at });
    }
    return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  function create(templateId: string): string {
    const id = newId("b").slice(2);
    write(id, { document: createFromTemplate(templateId), assets: {}, updated_at: new Date().toISOString() });
    return id;
  }

  function remove(id: string): void {
    storage.removeItem(PREFIX + id);
  }

  function host(id: string): EditorHost {
    const current = (): Stored => {
      const stored = read(id);
      if (!stored) throw new Error("This page doesn't exist in this browser.");
      return stored;
    };
    const save = (patch: Partial<Stored>) => write(id, { ...current(), ...patch, updated_at: new Date().toISOString() });
    return {
      async load() {
        const stored = current();
        return { document: stored.document, assets: stored.assets, page_url: null, branding: true };
      },
      async save(document: PageDocument) {
        save({ document });
      },
      async publish(document: PageDocument) {
        save({ document });
        return { url: null };
      },
      async upload(file: File) {
        if (file.size > 2_000_000) throw new Error("Images stored in the browser must be under 2 MB.");
        const url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        const asset_id = `local_${Date.now().toString(36)}`;
        save({ assets: { ...current().assets, [asset_id]: url } });
        return { asset_id, url };
      },
    };
  }

  return { list, create, remove, host };
}

export type LocalStore = ReturnType<typeof createLocalStore>;
