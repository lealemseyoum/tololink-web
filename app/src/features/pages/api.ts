/**
 * Pages (`/api/v1/pages`), always inside one workspace.
 *
 * Plain `fetch` with the same error handling as the typed client: these routes are newer than
 * `src/api/schema.d.ts`. Regenerate it (`npm run api:fetch && npm run api:types`) once the
 * backend with the pages module is deployed, then move these calls onto `api`.
 */
import { WORKSPACE_HEADER } from '@/api/client';
import { ApiError, toApiError } from '@/api/errors';

import type {
  EditorSession,
  QrCodeOptions,
  NewPageInput,
  PageDocument,
  PagesContext,
  PageSummary,
  SlugCheck,
  UploadedAsset,
} from './contract';

const BASE = '/api/v1/pages';

export async function pagesRequest<T>(
  ws: string,
  path: string,
  init: { method?: string; json?: unknown; body?: Blob; query?: Record<string, string> } = {},
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const headers: Record<string, string> = { [WORKSPACE_HEADER]: ws };
  let body: BodyInit | null = null;
  if (init.json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(init.json);
  } else if (init.body) {
    headers['Content-Type'] = init.body.type || 'application/octet-stream';
    body = init.body;
  }
  const qs = init.query ? `?${new URLSearchParams(init.query).toString()}` : '';
  let response: Response;
  try {
    response = await fetchImpl(`${BASE}${path}${qs}`, {
      method: init.method ?? 'GET',
      headers,
      body,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.');
  }
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    throw toApiError(response.status, data);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

/** A QR code image of a page (the response body as a Blob), with the same error handling as `pagesRequest`. */
export async function pagesImage(
  ws: string,
  path: string,
  query: Record<string, string>,
  fetchImpl: typeof fetch = fetch,
): Promise<Blob> {
  let response: Response;
  try {
    response = await fetchImpl(`${BASE}${path}?${new URLSearchParams(query).toString()}`, {
      method: 'GET',
      headers: { [WORKSPACE_HEADER]: ws },
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.');
  }
  if (!response.ok) {
    const data: unknown = await response.json().catch(() => null);
    throw toApiError(response.status, data);
  }
  return await response.blob();
}

export interface PagesApi {
  context(): Promise<PagesContext>;
  list(): Promise<PageSummary[]>;
  get(id: string): Promise<PageSummary>;
  create(input: NewPageInput): Promise<PageSummary>;
  update(id: string, changes: { title?: string; slug?: string }): Promise<PageSummary>;
  remove(id: string): Promise<void>;
  slugAvailable(slug: string, pageId?: string): Promise<SlugCheck>;
  session(id: string): Promise<EditorSession>;
  saveDraft(id: string, document: PageDocument): Promise<PageSummary>;
  publish(id: string): Promise<{ url: string; page: PageSummary }>;
  unpublish(id: string): Promise<PageSummary>;
  upload(id: string, file: Blob): Promise<UploadedAsset & { width: number; height: number }>;
  /** The QR code of a published page (`GET /pages/{id}/qr`). */
  qr(id: string, options: QrCodeOptions): Promise<Blob>;
}

/** The pages API of workspace `ws`. */
export function pagesApi(ws: string, fetchImpl: typeof fetch = fetch): PagesApi {
  const call = <T>(path: string, init?: Parameters<typeof pagesRequest>[2]) =>
    pagesRequest<T>(ws, path, init, fetchImpl);
  const id = (pageId: string) => `/${encodeURIComponent(pageId)}`;
  return {
    context: () => call('/context'),
    list: () => call('', { query: { limit: '200' } }),
    get: (pageId) => call(id(pageId)),
    create: (input) => call('', { method: 'POST', json: input }),
    update: (pageId, changes) => call(id(pageId), { method: 'PATCH', json: changes }),
    remove: (pageId) => call(id(pageId), { method: 'DELETE' }),
    slugAvailable: (slug, pageId) =>
      call('/slug-available', { query: pageId ? { slug, page_id: pageId } : { slug } }),
    session: (pageId) => call(`${id(pageId)}/session`),
    saveDraft: (pageId, document) =>
      call(`${id(pageId)}/draft`, { method: 'PUT', json: { document } }),
    publish: (pageId) => call(`${id(pageId)}/publish`, { method: 'POST' }),
    unpublish: (pageId) => call(`${id(pageId)}/unpublish`, { method: 'POST' }),
    upload: (pageId, file) => call(`${id(pageId)}/assets`, { method: 'POST', body: file }),
    qr: (pageId, options) =>
      pagesImage(
        ws,
        `${id(pageId)}/qr`,
        {
          format: options.format,
          ...(options.size ? { size: String(options.size) } : {}),
          ...(options.dark ? { dark: options.dark } : {}),
        },
        fetchImpl,
      ),
  };
}
