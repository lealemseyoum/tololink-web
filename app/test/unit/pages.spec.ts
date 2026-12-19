import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/errors';
import type { PageReport } from '@/api/types';
import { DEFAULT_FILTERS } from '@/features/analytics/filters';
import {
  formatRate,
  hasLinkFilters,
  pageRows,
  pageTiles,
  pageTrend,
  tapRows,
  topPages,
} from '@/features/pages/analytics';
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

describe('page QR codes', () => {
  const image = (type: string) => () =>
    new Response(new Blob(['x'], { type }), { status: 200, headers: { 'Content-Type': type } });

  it('asks for the image with the workspace header and only the options given', async () => {
    const f = fakeFetch({ 'GET /api/v1/pages/p%201/qr': image('image/svg+xml') });
    const blob = await pagesApi('ws1', f.impl).qr('p 1', { format: 'svg' });
    expect(blob.type).toBe('image/svg+xml');
    expect(f.calls[0]!.url).toBe('/api/v1/pages/p%201/qr?format=svg');
    expect(f.calls[0]!.init.headers).toMatchObject({ 'X-Org-Id': 'ws1' });

    const g = fakeFetch({ 'GET /api/v1/pages/p1/qr': image('image/png') });
    await pagesApi('ws1', g.impl).qr('p1', { format: 'png', size: 1024, dark: '#1d4ed8' });
    const params = new URL(g.calls[0]!.url, 'https://x').searchParams;
    expect(Object.fromEntries(params)).toEqual({ format: 'png', size: '1024', dark: '#1d4ed8' });
  });

  it('turns the answer for an unpublished page into an ApiError', async () => {
    const f = fakeFetch({
      'GET /api/v1/pages/p1/qr': () =>
        json(
          { error: 'page_not_published', message: 'publish the page before making its QR code' },
          409,
        ),
    });
    const err = await pagesApi('ws1', f.impl)
      .qr('p1', { format: 'svg' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('page_not_published');
  });

  it('is on the host, and failures reach onError', async () => {
    const f = fakeFetch({
      'GET /api/v1/pages/p1/qr': () => json({ error: 'not_found', message: 'no such page' }, 404),
    });
    const onError = vi.fn();
    const host = createToloLinkPagesHost({ api: () => pagesApi('ws1', f.impl), onError });
    await expect(host.qrCode!('p1', { format: 'svg' })).rejects.toBeInstanceOf(ApiError);
    expect(onError).toHaveBeenCalledOnce();
  });
});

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

describe('page analytics in the pages list', () => {
  const list = () => fakeFetch({ 'GET /api/v1/pages': () => json([{ id: 'p1' }, { id: 'p2' }]) });

  it('adds each page views and the analytics route', async () => {
    const f = list();
    const views = vi.fn(() => Promise.resolve({ p1: 12 }));
    const host = createToloLinkPagesHost({
      api: () => pagesApi('ws1', f.impl),
      views,
      analyticsRoute: (id) => ({ name: 'page-analytics', params: { id } }),
    });
    await expect(host.list()).resolves.toEqual([
      { id: 'p1', views: 12 },
      { id: 'p2', views: 0 },
    ]);
    expect(views).toHaveBeenCalledWith(['p1', 'p2']);
    expect(host.analyticsRoute?.('p1')).toEqual({ name: 'page-analytics', params: { id: 'p1' } });
  });

  it('still lists pages when views fail, without counts', async () => {
    const f = list();
    const host = createToloLinkPagesHost({
      api: () => pagesApi('ws1', f.impl),
      views: () => Promise.reject(new Error('down')),
    });
    await expect(host.list()).resolves.toEqual([{ id: 'p1' }, { id: 'p2' }]);
    expect(
      'analyticsRoute' in createToloLinkPagesHost({ api: () => pagesApi('ws1', f.impl) }),
    ).toBe(false);
  });
});

describe('page report helpers', () => {
  const report = {
    totals: {
      views: 10,
      unique_visitors: 7,
      clicks: 4,
      ctr: 40,
      actions: { phone: 2, email: 0, share: 5, save_contact: 1 },
    },
    sections: {
      referrers: [{ value: 't.me', views: 6, unique_visitors: 4 }],
      cities: [{ value: 'Adama', views: 2, unique_visitors: 2, country: 'ET', region: 'Oromia' }],
      trend: [{ start: '2026-12-10T00:00:00+03:00', views: 3, unique_visitors: 2, clicks: 1 }],
    },
  } as unknown as PageReport;

  it('gives view breakdowns the shared cards shape', () => {
    expect(pageRows(report, 'referrers')).toEqual([
      {
        value: 't.me',
        total: 6,
        clicks: 0,
        scans: 0,
        unique_visitors: 4,
        country: null,
        region: null,
      },
    ]);
    expect(pageRows(report, 'cities')[0]).toMatchObject({ total: 2, region: 'Oromia' });
    expect(pageRows(undefined, 'referrers')).toEqual([]);
    expect(pageTrend(report)[0]).toMatchObject({ views: 3, clicks: 1 });
  });

  it('lists taps most first, without zeros, and formats the rate', () => {
    expect(tapRows(report).map((r) => [r.value, r.total])).toEqual([
      ['Share', 5],
      ['Phone', 2],
      ['Save contact', 1],
    ]);
    expect(formatRate(40)).toBe('40%');
    expect(formatRate(12.345)).toBe('12.3%');
    expect(formatRate(null)).toBe('–');
  });
});

describe('pages summary helpers', () => {
  const report = {
    period: { days: 30 },
    totals: { views: 1200, unique_visitors: 900, clicks: 300, ctr: 25, actions: {} },
    change: { views: 20, unique_visitors: -5, clicks: null },
    sections: {
      pages: [
        {
          value: 'p1',
          title: 'Abebe',
          url: 'https://tolink.et/p/abebe',
          views: 9,
          unique_visitors: 7,
          clicks: 3,
        },
      ],
    },
  } as unknown as PageReport;

  it('lists top pages in the shared cards shape', () => {
    expect(topPages(report)).toEqual([
      { value: 'p1', title: 'Abebe', total: 9, clicks: 3, scans: 0, unique_visitors: 7 },
    ]);
    expect(topPages(undefined)).toEqual([]);
  });

  it('makes the KPI tiles with their change', () => {
    const tiles = Object.fromEntries(pageTiles(report).map((t) => [t.key, t]));
    expect(tiles.views).toMatchObject({ value: '1,200', change: '+20%', up: true });
    expect(tiles.unique_visitors).toMatchObject({ change: '-5%', up: false });
    expect(tiles.clicks!.change).toBe('');
    expect(tiles.ctr!.value).toBe('25%');
  });

  it('knows which filters pages ignore', () => {
    expect(hasLinkFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasLinkFilters({ ...DEFAULT_FILTERS, tag: 'promo' })).toBe(true);
    expect(hasLinkFilters({ ...DEFAULT_FILTERS, country: 'ET' })).toBe(false);
  });
});
