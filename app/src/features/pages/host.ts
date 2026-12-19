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
  /** All-time views by page id, shown on the pages list; a failure just hides the counts. */
  views?: (ids: string[]) => Promise<Record<string, number>>;
  /** The route of a page's analytics (adds "Analytics" to each page's menu). */
  analyticsRoute?: PagesHost['analyticsRoute'];
}

function guarded<T>(onError: HostOptions['onError'], call: () => Promise<T>): Promise<T> {
  return call().catch((err: unknown) => {
    onError?.(err);
    throw err;
  });
}

/** The server's reasons against a page address, in words. */
const SLUG_REASONS: Record<string, string> = {
  slug_taken: 'Another page has this address. Choose another one.',
  slug_reserved: 'This address is reserved. If it is your name or brand, contact us.',
  slug_premium: 'This address is premium. Paid plans include premium names.',
};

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
    list: () =>
      guarded(onError, async () => {
        const pages = await api().list();
        if (!options.views || !pages.length) return pages;
        const views = await options.views(pages.map((p) => p.id)).catch(() => null);
        return views ? pages.map((p) => ({ ...p, views: views[p.id] ?? 0 })) : pages;
      }),
    create: (input) => guarded(onError, () => api().create(input)),
    rename: (id, changes) => guarded(onError, () => api().update(id, changes)),
    remove: (id) => guarded(onError, () => api().remove(id)),
    checkSlug: async (slug, pageId) => {
      const answer = await guarded(onError, () => api().slugAvailable(slug, pageId));
      return answer.available
        ? answer
        : { ...answer, reason: SLUG_REASONS[answer.reason] ?? answer.reason };
    },
    unpublish: (id) => guarded(onError, () => api().unpublish(id)),
    qrCode: (id, qr) => guarded(onError, () => api().qr(id, qr)),
    editorHost: (id) => editorHostFor(options, id),
    ...(options.upgrade ? { upgrade: options.upgrade } : {}),
    ...(options.analyticsRoute ? { analyticsRoute: options.analyticsRoute } : {}),
  };
}
