import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/errors';
import { pagesApi } from '@/features/pages/api';
import type { PagesContext } from '@/features/pages/contract';
import { createToloLinkPagesHost } from '@/features/pages/host';
import { canCreatePage, usageLabel } from '@/features/pages/usage';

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

describe('usage', () => {
  const ctx = (over: Partial<PagesContext>): PagesContext => ({
    used: 1,
    limit: 1,
    custom_branding: false,
    upload_max_bytes: 1,
    base_url: 'https://tolink.et/p/',
    can_edit: true,
    ...over,
  });

  it('labels usage and the limit', () => {
    expect(usageLabel(ctx({}))).toBe('1 of 1 page used');
    expect(usageLabel(ctx({ used: 2, limit: 50 }))).toBe('2 of 50 pages used');
    expect(usageLabel(ctx({ used: 3, limit: null }))).toBe('3 pages');
  });

  it('allows a new page only under the limit and for editors', () => {
    expect(canCreatePage(ctx({}))).toBe(false);
    expect(canCreatePage(ctx({ used: 0 }))).toBe(true);
    expect(canCreatePage(ctx({ used: 0, can_edit: false }))).toBe(false);
    expect(canCreatePage(ctx({ limit: null }))).toBe(true);
  });
});
