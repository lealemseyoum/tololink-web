/**
 * ToloLink's implementation of the Pages editor's host interfaces, on the pages API.
 *
 * The editor plugin gets this object at install time and never sees authkit: the session
 * cookie and the workspace header come with every request, and failures arrive as ToloLink's
 * own `ApiError` (`limit_reached`, `slug_taken`, ...), like any other call in the dashboard.
 */
import type { EditorHost, PagesHost, SlugCheck } from './contract';
import type { PagesApi } from './api';

export interface HostOptions {
  /** The pages API of the current workspace (read on every call, so switching workspace just works). */
  api: () => PagesApi;
  /** Open ToloLink's plan page. */
  upgrade?: (reason: string) => void;
}

export function editorHostFor(api: () => PagesApi, pageId: string): EditorHost {
  return {
    async load() {
      const s = await api().session(pageId);
      return { ...s, published_document: s.published_document ?? null };
    },
    async save(document) {
      await api().saveDraft(pageId, document);
    },
    async publish(document) {
      // The editor publishes what it shows: save first, so the server renders the same draft.
      await api().saveDraft(pageId, document);
      const { url } = await api().publish(pageId);
      return { url };
    },
    async upload(file) {
      const { asset_id, url } = await api().upload(pageId, file);
      return { asset_id, url };
    },
  };
}

export function createToloLinkPagesHost(options: HostOptions): PagesHost {
  const { api } = options;
  return {
    getContext: () => api().context(),
    list: () => api().list(),
    create: (input) => api().create(input),
    rename: (id, changes) => api().update(id, changes),
    remove: (id) => api().remove(id),
    checkSlug: (slug, pageId): Promise<SlugCheck> => api().slugAvailable(slug, pageId),
    unpublish: (id) => api().unpublish(id),
    editorHost: (id) => editorHostFor(api, id),
    ...(options.upgrade ? { upgrade: options.upgrade } : {}),
  };
}
