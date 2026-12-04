import { describe, expect, it, vi } from 'vitest';

import { createApiClient, inWorkspace, unwrap, WORKSPACE_HEADER } from '@/api/client';
import { ApiError } from '@/api/errors';

function fakeFetch(status: number, body: unknown) {
  const response = () =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  return vi.fn<typeof fetch>(() => Promise.resolve(response()));
}

describe('api client', () => {
  it('sends the workspace header and returns data', async () => {
    const fetch = fakeFetch(200, { id: 'w1', name: 'Acme', slug: 'acme', roles: ['owner'] });
    const api = createApiClient({ baseUrl: 'http://test', fetch });
    const ws = await unwrap(api.GET('/api/v1/workspaces/current', inWorkspace('w1')));
    expect(ws.name).toBe('Acme');
    const req = fetch.mock.calls[0]![0] as Request;
    expect(req.url).toBe('http://test/api/v1/workspaces/current');
    expect(req.headers.get(WORKSPACE_HEADER)).toBe('w1');
  });

  it('throws ApiError for error answers', async () => {
    const api = createApiClient({
      baseUrl: 'http://test',
      fetch: fakeFetch(404, { error: 'not_found', message: 'No such link.' }),
    });
    const call = unwrap(api.GET('/api/v1/links/{link_id}', { params: { path: { link_id: 7 } } }));
    await expect(call).rejects.toMatchObject({
      status: 404,
      code: 'not_found',
      message: 'No such link.',
    });
    await expect(call).rejects.toBeInstanceOf(ApiError);
  });

  it('turns network failures into ApiError', async () => {
    const api = createApiClient({
      baseUrl: 'http://test',
      fetch: () => Promise.reject(new TypeError('Failed to fetch')),
    });
    await expect(unwrap(api.GET('/api/v1/health'))).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
    });
  });
});
