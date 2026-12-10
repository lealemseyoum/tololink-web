import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/errors';
import { pagesApi } from '@/features/pages/api';
import { createToloLinkPagesHost } from '@/features/pages/host';

type Call = { url: string; init: RequestInit };

function fakeFetch(answers: Record<string, () => Response>) {
  const calls: Call[] = [];
  const impl = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, init });
    const key = `${init.method} ${url.split('?')[0]}`;
    const answer = answers[key];
    if (!answer) throw new Error(`unexpected ${key}`);
    return Promise.resolve(answer());
  });
  return { calls, impl: impl as unknown as typeof fetch };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('pagesApi', () => {
  it('sends the workspace header and JSON bodies', async () => {
    const f = fakeFetch({ 'POST /api/v1/pages': () => json({ id: 'p1' }, 201) });
    await pagesApi('ws1', f.impl).create({ title: 'Abebe', slug: 'abebe', document: { a: 1 } });
    const { url, init } = f.calls[0]!;
    expect(url).toBe('/api/v1/pages');
    expect(init.headers).toMatchObject({ 'X-Org-Id': 'ws1', 'Content-Type': 'application/json' });
    expect(JSON.parse(init.body as string)).toEqual({
      title: 'Abebe',
      slug: 'abebe',
      document: { a: 1 },
    });
  });

  it('turns ToloLink errors into ApiError', async () => {
    const f = fakeFetch({
      'POST /api/v1/pages': () =>
        json(
          { error: 'limit_reached', message: 'no more pages', detail: { key: 'pages.max' } },
          403,
        ),
    });
    const err = await pagesApi('ws1', f.impl)
      .create({ title: 'B', slug: 'bbb', document: {} })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('limit_reached');
    expect((err as ApiError).status).toBe(403);
  });

  it('passes the slug check query and handles 204', async () => {
    const f = fakeFetch({
      'GET /api/v1/pages/slug-available': () => json({ slug: 'abebe', available: true }),
      'DELETE /api/v1/pages/p1': () => new Response(null, { status: 204 }),
    });
    const api = pagesApi('ws1', f.impl);
    await api.slugAvailable('Abebe', 'p1');
    expect(f.calls[0]!.url).toBe('/api/v1/pages/slug-available?slug=Abebe&page_id=p1');
    await expect(api.remove('p1')).resolves.toBeUndefined();
  });
});

describe('createToloLinkPagesHost', () => {
  it('saves the draft before publishing, and uploads raw bytes', async () => {
    const f = fakeFetch({
      'PUT /api/v1/pages/p1/draft': () => json({ id: 'p1' }),
      'POST /api/v1/pages/p1/publish': () => json({ url: 'https://tolink.et/p/abebe', page: {} }),
      'POST /api/v1/pages/p1/assets': () =>
        json({ asset_id: 'a1', url: 'https://tolink.et/p/_media/x.png', width: 1, height: 1 }, 201),
      'GET /api/v1/pages/p1/session': () =>
        json({ document: {}, assets: {}, page_url: null, branding: true }),
    });
    const host = createToloLinkPagesHost({ api: () => pagesApi('ws1', f.impl) });
    const editor = host.editorHost('p1');

    await expect(editor.publish({ blocks: [] })).resolves.toEqual({
      url: 'https://tolink.et/p/abebe',
    });
    expect(f.calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      'PUT /api/v1/pages/p1/draft',
      'POST /api/v1/pages/p1/publish',
    ]);

    const file = new File([new Uint8Array([1, 2])], 'a.png', { type: 'image/png' });
    await expect(editor.upload!(file)).resolves.toEqual({
      asset_id: 'a1',
      url: 'https://tolink.et/p/_media/x.png',
    });
    expect(f.calls[2]!.init.headers).toMatchObject({ 'Content-Type': 'image/png' });

    const session = await editor.load();
    expect(session.published_document).toBeNull();
  });
});

describe('host errors', () => {
  it('reports failures to onError and still rejects', async () => {
    const f = fakeFetch({
      'GET /api/v1/pages': () => json({ error: 'unauthorized', message: 'sign in' }, 401),
    });
    const seen: unknown[] = [];
    const host = createToloLinkPagesHost({
      api: () => pagesApi('ws1', f.impl),
      onError: (e) => seen.push(e),
    });
    await expect(host.list()).rejects.toBeInstanceOf(ApiError);
    expect((seen[0] as ApiError).status).toBe(401);
  });
});
