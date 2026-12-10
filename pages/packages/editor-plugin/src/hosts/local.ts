import { newId, type PageDocument as CoreDocument } from "@tololink-pages/core";
import type { EditorHost, NewPageInput, PagesContext, PagesHost, PageSummary, SlugCheck } from "../contract";
import { publishState } from "../state";

/**
 * A PagesHost that keeps pages and images in the browser (localStorage). It makes the editor
 * usable on its own (apps/editor) and in development and tests; a host app such as ToloLink
 * supplies its own PagesHost on its API. Each page keeps a draft and, once published, a copy of
 * what was published. Nothing is rendered: "publish" only records the published copy.
 */
export interface LocalPagesHostOptions {
  /** Default: window.localStorage. Pass an in-memory Storage for tests. */
  storage?: Storage;
  /** Shown as the page address prefix. Default: "<origin>/p/". */
  baseUrl?: string;
  /** Pages allowed (null: unlimited, the default), to try the limit states. */
  limit?: number | null;
  /** Largest image, bytes. Images are kept as data URLs, so keep it small. Default 2 MB. */
  uploadMaxBytes?: number;
  /** The user may edit. Default true; false shows the read-only states. */
  canEdit?: boolean;
}

interface Stored {
  document: unknown;
  assets: Record<string, string>;
  updated_at: string;
  published?: { document: unknown; at: string } | null;
  /** Added in 0.2; pages stored before fall back to the SEO title and the id. */
  title?: string;
  slug?: string;
  version?: number;
}

const PREFIX = "tololink-pages:page:";

export function createLocalPagesHost(options: LocalPagesHostOptions = {}): PagesHost {
  const storage = options.storage ?? window.localStorage;
  const baseUrl = options.baseUrl ?? (typeof location === "undefined" ? "http://localhost/p/" : `${location.origin}/p/`);
  const uploadMax = options.uploadMaxBytes ?? 2_000_000;

  const read = (id: string): Stored | null => {
    const raw = storage.getItem(PREFIX + id);
    return raw ? (JSON.parse(raw) as Stored) : null;
  };
  const write = (id: string, value: Stored) => storage.setItem(PREFIX + id, JSON.stringify(value));
  const ids = (): string[] => {
    const out: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(PREFIX)) out.push(key.slice(PREFIX.length));
    }
    return out;
  };
  const existing = (id: string): Stored => {
    const stored = read(id);
    if (!stored) throw new Error("This page doesn't exist in this browser.");
    return stored;
  };
  const slugOf = (id: string, stored: Stored) => stored.slug ?? id.toLowerCase().replace(/[^a-z0-9_-]/g, "");

  function summary(id: string, stored: Stored): PageSummary {
    const doc = stored.document as Partial<CoreDocument> | undefined;
    const slug = slugOf(id, stored);
    return {
      id,
      title: stored.title ?? doc?.seo?.title ?? "Untitled page",
      slug,
      page_type: doc?.page_type?.id ?? "",
      state: publishState(stored.document, stored.published?.document),
      url: baseUrl + slug,
      document: (stored.document ?? {}) as Record<string, unknown>,
      version: stored.version ?? (stored.published ? 1 : 0),
      published_at: stored.published?.at ?? null,
      updated_at: stored.updated_at,
      assets: stored.assets,
    };
  }

  function list(): PageSummary[] {
    return ids()
      .map((id) => [id, read(id)] as const)
      .filter((entry): entry is readonly [string, Stored] => entry[1] !== null)
      .map(([id, stored]) => summary(id, stored))
      .sort((a, b) => (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
  }

  function slugTaken(slug: string, pageId?: string): boolean {
    return ids().some((id) => id !== pageId && read(id) && slugOf(id, read(id)!) === slug);
  }

  function context(): PagesContext {
    return {
      used: ids().length,
      limit: options.limit ?? null,
      custom_branding: false,
      upload_max_bytes: uploadMax,
      base_url: baseUrl,
      can_edit: options.canEdit ?? true,
    };
  }

  function editorHost(id: string): EditorHost {
    const save = (patch: Partial<Stored>) => write(id, { ...existing(id), ...patch, updated_at: new Date().toISOString() });
    return {
      async load() {
        const stored = existing(id);
        return {
          document: stored.document,
          assets: stored.assets,
          page_url: null,
          branding: true,
          published_document: stored.published?.document ?? null,
        };
      },
      async save(document) {
        save({ document });
      },
      async publish(document) {
        save({ document, published: { document, at: new Date().toISOString() }, version: (existing(id).version ?? 0) + 1 });
        return { url: null };
      },
      async upload(file: File) {
        if (file.size > uploadMax) throw new Error(`Images stored in the browser must be under ${Math.round(uploadMax / 1_000_000)} MB.`);
        const url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
        const asset_id = `local_${Date.now().toString(36)}`;
        save({ assets: { ...existing(id).assets, [asset_id]: url } });
        return { asset_id, url };
      },
    };
  }

  return {
    async getContext() {
      return context();
    },
    async list() {
      return list();
    },
    async create(input: NewPageInput) {
      const ctx = context();
      if (!ctx.can_edit) throw new Error("You can't create pages.");
      if (ctx.limit !== null && ctx.used >= ctx.limit) throw new Error(`Your plan allows ${ctx.limit} pages.`);
      if (slugTaken(input.slug)) throw new Error(`The address ${input.slug} is taken.`);
      const id = newId("b").slice(2);
      const stored: Stored = { document: input.document, assets: {}, updated_at: new Date().toISOString(), published: null, title: input.title, slug: input.slug, version: 0 };
      write(id, stored);
      return summary(id, stored);
    },
    async rename(id, changes) {
      const stored = existing(id);
      if (changes.slug !== undefined && slugTaken(changes.slug, id)) throw new Error(`The address ${changes.slug} is taken.`);
      const next: Stored = {
        ...stored,
        ...(changes.title !== undefined ? { title: changes.title } : {}),
        ...(changes.slug !== undefined ? { slug: changes.slug } : {}),
        updated_at: new Date().toISOString(),
      };
      write(id, next);
      return summary(id, next);
    },
    async remove(id) {
      storage.removeItem(PREFIX + id);
    },
    async checkSlug(slug, pageId): Promise<SlugCheck> {
      return slugTaken(slug, pageId) ? { slug, available: false, reason: "Another page has this address." } : { slug, available: true };
    },
    async unpublish(id) {
      const next: Stored = { ...existing(id), published: null };
      write(id, next);
      return summary(id, next);
    },
    editorHost,
  };
}
