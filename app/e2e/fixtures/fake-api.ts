/**
 * An in-memory stand-in for the ToloLink API, answering the browser's
 * `/api/v1/...` requests through Playwright routing.
 */
import { test as base, type Page, type Route } from '@playwright/test';

export const PASSWORD = 'correct horse battery staple';

interface Workspace {
  id: string;
  name: string;
  slug: string;
  roles: string[];
}

type Json = Record<string, unknown>;

/** A 1x1 PNG, enough for download tests. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==',
  'base64',
);
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><rect width="7" height="7"/></svg>';

export class FakeApi {
  links: Json[] = [];
  qrCodes: Json[] = [];
  private nextLinkId = 1;
  /** Query strings of every analytics request, in order. */
  reportQueries: { report: string; params: URLSearchParams }[] = [];
  exportPolls = 0;

  signedIn = false;
  email = 'ada@example.com';
  workspaces: Workspace[] = [];
  /** `X-Org-Id` of every workspace-scoped request, in order. */
  workspaceHeaders: string[] = [];

  addWorkspace(name: string, roles = ['owner']): Workspace {
    const w = {
      id: crypto.randomUUID(),
      name,
      slug: name.toLowerCase().replace(/\W+/g, '-'),
      roles,
    };
    this.workspaces.push(w);
    return w;
  }

  addLink(fields: Json = {}): Json {
    const id = this.nextLinkId++;
    const back = (fields.back_half as string | undefined) ?? `abc${id}xyz`;
    const link = {
      id,
      short_url: `https://tolink.et/${back}`,
      domain: 'tolink.et',
      back_half: back,
      kind: fields.back_half ? 'alias' : 'generated',
      destination: 'https://example.com',
      long_url: 'https://example.com',
      title: null,
      tags: [],
      utm: { source: null, medium: null, campaign: null, term: null, content: null },
      expires_at: null,
      archived: false,
      archived_at: null,
      blocked: false,
      created_by: 'u1',
      created_at: new Date().toISOString(),
      updated_at: null,
      ...fields,
    };
    link.long_url = link.destination;
    this.links.unshift(link);
    return link;
  }

  addQr(fields: Json = {}): Json {
    const id = crypto.randomUUID();
    const qr = {
      id,
      type: 'url',
      dynamic: true,
      title: null,
      link_id: null,
      content: {},
      encoded_text: 'https://tolink.et/abc?r=qr',
      dark: '#000000',
      light: '#ffffff',
      error_correction: 'M',
      encoded_level: 'M',
      designation: '2-M',
      has_logo: false,
      svg_url: `http://localhost/api/v1/qr-codes/${id}/image.svg`,
      png_url: `http://localhost/api/v1/qr-codes/${id}/image.png`,
      created_by: 'u1',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...fields,
    };
    qr.dynamic = qr.type === 'url';
    this.qrCodes.unshift(qr);
    return qr;
  }

  private exportJob(status: 'pending' | 'ready') {
    return {
      id: 'e1',
      kind: 'report',
      report: 'full',
      format: 'xlsx',
      status,
      filename: status === 'ready' ? 'tololink-report.xlsx' : null,
      size_bytes: null,
      error: null,
      download_url: null,
      created_at: null,
      finished_at: null,
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    };
  }

  /** A small fixed report; scoped to one link it has fewer engagements. */
  private report(name: string, params: URLSearchParams): Json {
    const scoped = params.has('link_id');
    const c = (clicks: number, scans: number) => ({
      clicks,
      scans,
      total: clicks + scans,
      unique_visitors: Math.round((clicks + scans) * 0.8),
    });
    const totals = scoped ? c(40, 10) : c(120, 30);
    const sections: Record<string, Json[]> = {};
    if (name === 'traffic') {
      sections.trend = [1, 2, 3].map((d) => ({
        start: `2026-12-0${d}T00:00:00+03:00`,
        ...c(10 * d, d),
      }));
      sections.links = [
        { value: 1, short_url: 'https://tolink.et/menu', title: 'Menu', ...c(80, 20) },
        { value: 2, deleted: true, ...c(40, 10) },
      ];
      sections.referrers = [
        { value: 't.me', ...c(60, 0) },
        { value: null, ...c(60, 30) },
      ];
    }
    if (name === 'geography') {
      sections.countries = [
        { value: 'ET', ...c(100, 30) },
        { value: null, ...c(20, 0) },
      ];
      sections.regions = [];
      sections.cities = [
        { value: 'Addis Ababa', country: 'ET', region: 'Addis Ababa', ...c(90, 30) },
      ];
    }
    return {
      report: name,
      period: {
        start: '2026-11-05',
        end: '2026-12-04',
        days: 30,
        time_zone: params.get('tz'),
        truncated: false,
      },
      filters: {},
      totals,
      previous: name === 'overview' ? c(100, 20) : null,
      change:
        name === 'overview' ? { clicks: 20, scans: 50, total: 25, unique_visitors: 25 } : null,
      sections,
      meta: {},
    };
  }

  async install(page: Page) {
    await page.route('**/api/v1/**', (route) => this.handle(route));
  }

  private json(route: Route, status: number, body: unknown) {
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  }

  private async handle(route: Route) {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace('/api/v1', '');
    const method = req.method();
    const unauthenticated = () =>
      this.json(route, 401, { detail: 'Not authenticated.', code: 'unauthenticated' });

    if (method === 'POST' && path === '/auth/sign-in') {
      const body = req.postDataJSON() as { email: string; password: string };
      if (body.email !== this.email || body.password !== PASSWORD) {
        return this.json(route, 401, {
          detail: 'Invalid credentials.',
          code: 'invalid_credentials',
        });
      }
      this.signedIn = true;
      return this.json(route, 200, { authenticated: true });
    }
    if (method === 'POST' && path === '/auth/register') {
      return this.json(route, 202, { status: 'pending_verification' });
    }
    if (method === 'GET' && path === '/plans') {
      return this.json(route, 200, [
        { code: 'free', name: 'Free', prices: [], capabilities: {}, limits: {} },
      ]);
    }
    if (!this.signedIn) return unauthenticated();

    if (method === 'GET' && path === '/auth/me') {
      return this.json(route, 200, {
        user_id: 'u1',
        email: this.email,
        aal: 1,
        amr: ['pwd'],
        roles: [],
        permissions: [],
        transport: 'cookie',
      });
    }
    if (method === 'POST' && path === '/auth/sign-out') {
      this.signedIn = false;
      return route.fulfill({ status: 204 });
    }
    if (method === 'GET' && path === '/auth/me/orgs') {
      return this.json(
        route,
        200,
        this.workspaces.map((w) => ({
          ...w,
          kind: 'default',
          parent_id: null,
          attributes: {},
          created_at: null,
        })),
      );
    }
    if (method === 'POST' && path === '/auth/orgs') {
      const { name } = req.postDataJSON() as { name: string };
      const w = this.addWorkspace(name);
      return this.json(route, 201, { ...w, kind: 'default', parent_id: null, attributes: {} });
    }
    if (method === 'GET' && path === '/workspaces/current/entitlements') {
      const id = (await req.headerValue('x-org-id')) ?? '';
      this.workspaceHeaders.push(id);
      return this.json(route, 200, {
        plan: 'free',
        capabilities: { 'export.csv': true, 'export.xlsx': true, 'qr.logo': false },
        limits: { 'links.per_month': 50 },
      });
    }
    return (
      this.handleLinksAndQr(route, method, path) ??
      this.json(route, 404, {
        error: 'not_found',
        message: `No fake for ${method} ${path}`,
      })
    );
  }

  /** Answers links and QR code routes; `null` when the route is not one of them. */
  private handleLinksAndQr(route: Route, method: string, path: string): Promise<void> | null {
    const req = route.request();
    const url = new URL(req.url());
    const body = () => (req.postDataJSON() ?? {}) as Json;
    let m: RegExpMatchArray | null;

    if (method === 'GET' && path === '/utm-templates') return this.json(route, 200, []);

    if ((m = /^\/analytics\/(\w+)$/.exec(path)) && method === 'GET') {
      this.reportQueries.push({ report: m[1]!, params: url.searchParams });
      return this.json(route, 200, this.report(m[1]!, url.searchParams));
    }
    if (path === '/exports' && method === 'POST') {
      this.exportPolls = 0;
      return this.json(route, 202, this.exportJob('pending'));
    }
    if (path === '/exports/e1' && method === 'GET') {
      this.exportPolls += 1;
      return this.json(route, 200, this.exportJob(this.exportPolls >= 2 ? 'ready' : 'pending'));
    }
    if (path === '/exports/e1/download' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        body: Buffer.from('PK fake xlsx'),
      });
    }

    if (path === '/links' && method === 'GET') {
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const archived = url.searchParams.get('archived') === 'true';
      const links = this.links.filter(
        (l) =>
          l.archived === archived &&
          (!q ||
            `${l.title as string} ${l.destination as string} ${l.back_half as string}`
              .toLowerCase()
              .includes(q)),
      );
      return this.json(route, 200, { links, next_before: null });
    }
    if (path === '/links' && method === 'POST') {
      const b = body();
      if (!/^https?:\/\//.test(b.destination as string)) {
        return this.json(route, 422, {
          error: 'scheme_not_allowed',
          message: 'destination must start with http:// or https://',
        });
      }
      if (b.back_half && this.links.some((l) => l.back_half === b.back_half)) {
        return this.json(route, 409, { error: 'conflict', message: 'this back-half is taken' });
      }
      const { utm_template_id: _t, ...fields } = b;
      void _t;
      return this.json(route, 201, this.addLink(fields));
    }
    if ((m = /^\/links\/(\d+)(\/archive|\/unarchive)?$/.exec(path))) {
      const link = this.links.find((l) => l.id === Number(m![1]));
      if (!link) return this.json(route, 404, { error: 'not_found', message: 'no such link' });
      if (method === 'GET') return this.json(route, 200, link);
      if (method === 'PATCH') {
        Object.assign(link, body(), { updated_at: new Date().toISOString() });
        return this.json(route, 200, link);
      }
      if (method === 'POST' && m[2]) {
        link.archived = m[2] === '/archive';
        return this.json(route, 200, link);
      }
      if (method === 'DELETE') {
        this.links = this.links.filter((l) => l !== link);
        return route.fulfill({ status: 204 });
      }
    }

    if (path === '/qr-codes' && method === 'GET') {
      const linkId = url.searchParams.get('link_id');
      const type = url.searchParams.get('type');
      return this.json(
        route,
        200,
        this.qrCodes.filter(
          (q) => (!linkId || q.link_id === Number(linkId)) && (!type || q.type === type),
        ),
      );
    }
    if (path === '/qr-codes' && method === 'POST') {
      const b = body();
      let linkId = (b.link_id as number | undefined) ?? null;
      let encoded = '';
      if (b.link) {
        const link = this.addLink(b.link as Json);
        linkId = link.id as number;
        encoded = `${link.short_url as string}?r=qr`;
      }
      const { link: _l, ...fields } = b;
      void _l;
      return this.json(
        route,
        201,
        this.addQr({ ...fields, link_id: linkId, encoded_text: encoded || 'static' }),
      );
    }
    if ((m = /^\/qr-codes\/([\w-]+)(\/image\.(svg|png)|\/logo)?$/.exec(path))) {
      const qr = this.qrCodes.find((q) => q.id === m![1]);
      if (!qr) return this.json(route, 404, { error: 'not_found', message: 'no such QR code' });
      if (m[3] === 'svg')
        return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SVG });
      if (m[3] === 'png')
        return route.fulfill({ status: 200, contentType: 'image/png', body: PNG });
      if (m[2] === '/logo') {
        qr.has_logo = method === 'PUT';
        qr.updated_at = new Date().toISOString();
        return this.json(route, 200, qr);
      }
      if (method === 'PATCH') {
        Object.assign(qr, body(), { updated_at: new Date().toISOString() });
        return this.json(route, 200, qr);
      }
      if (method === 'DELETE') {
        this.qrCodes = this.qrCodes.filter((q) => q !== qr);
        return route.fulfill({ status: 204 });
      }
    }
    return null;
  }
}

export const test = base.extend<{ api: FakeApi }>({
  // auto: every test gets the fake, so no request ever reaches the dev server's proxy.
  api: [
    async ({ page }, use) => {
      const api = new FakeApi();
      await api.install(page);
      page.on('pageerror', (err) => console.error(`[page error] ${err.message}`));
      await use(api);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
