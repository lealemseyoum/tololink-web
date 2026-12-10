/**
 * ToloLink's implementation of the Pages editor's host interfaces, on the pages API.
 *
 * The editor plugin gets this object at install time and never sees authkit: the session
 * cookie and the workspace header come with every request, and failures arrive as ToloLink's
 * own `ApiError` (`limit_reached`, `slug_taken`, ...), whose message the editor shows.
 */
import type { PagesApi } from './api';
import type { EditorHost, PagesHost } from './contract';

export interface HostOptions {
  /** The pages API of the current workspace (read on every call, so switching workspace just works). */
  api: () => PagesApi;
  /** Open ToloLink's plan page. */
  upgrade?: (reason: string) => void;
  /** Every failed call, before the editor sees it (the app signs out on 401 here). */
  onError?: (err: unknown) => void;
}

function guarded<T>(onError: HostOptions['onError'], call: () => Promise<T>): Promise<T> {
  return call().catch((err: unknown) => {
    onError?.(err);
    throw err;
  });
}

export function editorHostFor(options: HostOptions, pageId: string): EditorHost {
  const { api, onError } = options;
  return {
    load: () =>
      guarded(onError, async () => {
        const s = await api().session(pageId);
        return { ...s, published_document: s.published_document ?? null };
      }),
    save: (document) =>
      guarded(onError, async () => {
        await api().saveDraft(pageId, document);
      }),
    // The editor publishes what it shows: save first, so the server renders the same draft.
    publish: (document) =>
      guarded(onError, async () => {
        await api().saveDraft(pageId, document);
        const { url } = await api().publish(pageId);
        return { url };
      }),
    upload: (file) =>
      guarded(onError, async () => {
        const { asset_id, url } = await api().upload(pageId, file);
        return { asset_id, url };
      }),
  };
}

export function createToloLinkPagesHost(options: HostOptions): PagesHost {
  const { api, onError } = options;
  return {
    getContext: () => guarded(onError, () => api().context()),
    list: () => guarded(onError, () => api().list()),
    create: (input) => guarded(onError, () => api().create(input)),
    rename: (id, changes) => guarded(onError, () => api().update(id, changes)),
    remove: (id) => guarded(onError, () => api().remove(id)),
    checkSlug: (slug, pageId) => guarded(onError, () => api().slugAvailable(slug, pageId)),
    unpublish: (id) => guarded(onError, () => api().unpublish(id)),
    editorHost: (id) => editorHostFor(options, id),
    ...(options.upgrade ? { upgrade: options.upgrade } : {}),
  };
}
