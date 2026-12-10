import { createBlank, createFromTemplate, newId, type PageDocument } from "@tololink-pages/core";
import type { EditorHost } from "../host";

/**
 * Keeps pages and images in the browser (localStorage). It makes the editor usable on its own
 * and in development; a deployment that stores pages elsewhere supplies its own EditorHost.
 * Each page keeps a draft and, once published, a copy of what was published.
 */
export type PublishState = "draft" | "published" | "changed";

export interface LocalPageSummary {
  id: string;
  title: string;
  page_type: string;
  updated_at: string;
  published_at: string | null;
  /** draft: never published; published: live and unchanged; changed: unpublished changes. */
  state: PublishState;
  document: unknown;
  assets: Record<string, string>;
}

interface Stored {
  document: unknown;
  assets: Record<string, string>;
  updated_at: string;
  published?: { document: unknown; at: string } | null;
}

/** What to create a page from: a template, or a blank page of a page type ("start from scratch"). */
export type PageSource = { template: string } | { blank: string };

const PREFIX = "tololink-pages:page:";

export function publishState(document: unknown, published: unknown): PublishState {
  if (published === null || published === undefined) return "draft";
  return canonical(document) === canonical(published) ? "published" : "changed";
}

/** JSON with object keys sorted, so the same content compares equal whatever order edits left. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v,
  );
}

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
      if (!stored) continue;
      const doc = stored.document as Partial<PageDocument> | undefined;
      out.push({
        id,
        title: doc?.seo?.title ?? "Untitled page",
        page_type: doc?.page_type?.id ?? "",
        updated_at: stored.updated_at,
        published_at: stored.published?.at ?? null,
        state: publishState(stored.document, stored.published?.document),
        document: stored.document,
        assets: stored.assets,
      });
    }
    return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  /** Creates a page and returns its id. `title` names it (the page's SEO title). */
  function create(source: PageSource | string, title?: string): string {
    const from = typeof source === "string" ? { template: source } : source;
    const document = "template" in from ? createFromTemplate(from.template) : createBlank(from.blank);
    const name = title?.trim();
    if (name) document.seo = { ...document.seo, title: name.slice(0, 70) };
    const id = newId("b").slice(2);
    write(id, { document, assets: {}, updated_at: new Date().toISOString(), published: null });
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
        return { document: stored.document, assets: stored.assets, page_url: null, branding: true, published_document: stored.published?.document ?? null };
      },
      async save(document: PageDocument) {
        save({ document });
      },
      async publish(document: PageDocument) {
        save({ document, published: { document, at: new Date().toISOString() } });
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
