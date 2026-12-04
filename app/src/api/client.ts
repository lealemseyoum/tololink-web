/**
 * Typed client for the ToloLink API (`/api/v1`).
 *
 * Types come from `src/api/schema.d.ts`, generated from the backend's OpenAPI
 * document (`npm run api:types`). The dashboard is served from the same origin
 * as the API, so authentication is authkit's session cookie; browsers send it
 * by themselves and the backend's CSRF check accepts same-origin requests.
 *
 * Every non-2xx response is thrown as an {@link ApiError}, so callers only see
 * successful data.
 */
import createClient, { type Middleware } from 'openapi-fetch';

import { ApiError, toApiError } from './errors';
import type { paths } from './schema';

/** Header that picks the workspace (an authkit organisation) a request acts in. */
export const WORKSPACE_HEADER = 'X-Org-Id';

/** Headers for a request made inside workspace `workspaceId`. */
export function inWorkspace(workspaceId: string): { headers: Record<string, string> } {
  return { headers: { [WORKSPACE_HEADER]: workspaceId } };
}

export const throwOnError: Middleware = {
  async onResponse({ response }) {
    if (response.ok) return response;
    const body: unknown = await response
      .clone()
      .json()
      .catch(() => null);
    throw toApiError(response.status, body);
  },
  onError({ error }) {
    if (error instanceof ApiError) return error;
    return new ApiError(0, 'network_error', 'Cannot reach the server. Check your connection.');
  },
};

export function createApiClient(options: { baseUrl?: string; fetch?: typeof fetch } = {}) {
  const client = createClient<paths>({
    baseUrl: options.baseUrl ?? '',
    credentials: 'same-origin',
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });
  client.use(throwOnError);
  return client;
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** The app's client. Requests go to the page's own origin (`/api/v1/...`). */
export const api = createApiClient();

/**
 * Return `data` of a successful call. {@link throwOnError} has already thrown
 * for failures, so a missing body only happens for 204 responses.
 */
export async function unwrap<T>(call: Promise<{ data?: T }>): Promise<T> {
  const { data } = await call;
  return data as T;
}
