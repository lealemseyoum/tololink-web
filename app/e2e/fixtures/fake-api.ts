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
  utmTemplates: Json[] = [];
  qrCodes: Json[] = [];
  pages: Json[] = [];
  /** The query strings of the page QR codes asked for so far (`?format=svg&dark=...`). */
  qrRequests: string[] = [];
  campaigns: Json[] = [];
  /** Campaign id of each link and page in one. */
  linkCampaign = new Map<number, string>();
  pageCampaign = new Map<string, string>();
  private nextLinkId = 1;
  /** Query strings of every analytics request, in order. */
  reportQueries: { report: string; params: URLSearchParams }[] = [];
  exportPolls = 0;

  /** Paying for a plan (authkit billing + Chapa): the plan the workspace is on, when it ends, its invoices. */
  plan = 'free';
  planUntil: string | null = null;
  invoices: Json[] = [];
  private subscription: Json | null = null;
  /** The server has no payment provider: no payment methods are offered. */
  noPaymentMethods = false;
  /** What Chapa says when the page asks; `processing` is answered this many times first. */
  chapaPays: 'paid' | 'failed' | 'review' = 'paid';
  chapaPendingFirst = 0;
  verifyCalls = 0;
  private payment: Json | null = null;

  signedIn = false;
  /** The address the verify-email page asked a new link for. */
  verificationResent: string | null = null;
  /** The phrase the dashboard sent to delete the account. */
  accountDeleted: string | null = null;
  email = 'ada@example.com';
  /** Entitlements of every workspace. */
  capabilities: Record<string, boolean> = {
    'export.csv': true,
    'export.xlsx': true,
    'qr.logo': false,
  };
  limits: Record<string, number | null> = { 'links.per_month': 50, 'members.max': 5 };
  /** What GET /pages/context reports; false shows the Pages screens read-only. */
  canEditPages = true;
  /** Images uploaded to pages so far; numbers the asset ids. */
  private uploads = 0;
  /** Image uploads answer 500 while this is set (the page must still be created). */
  failUploads = false;
  /** Image files uploaded so far, as `<page id>:<file name>`. */
  uploaded: string[] = [];

  // --- settings state ---
  emailDelivery = false;
  /** Sign-in asks for a second factor (code `123456`, or a recovery code). */
  mfaEnabled = false;
  private mfaChallenge = false;
  /** How many sensitive calls answer `step_up_required` before succeeding. */
  stepUps = 0;
  /** Successful sign-ins (including re-authentication). */
  signIns = 0;
  profile: Json = {
    display_name: null,
    given_name: null,
    family_name: null,
    phone: null,
    timezone: null,
    locale: null,
  };
  sessions: Json[] = [
    {
      id: 's-current',
      created_at: '2026-12-01T08:00:00Z',
      last_seen_at: '2026-12-04T08:00:00Z',
      ip: '10.0.0.2',
      user_agent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36',
      aal: 1,
      current: true,
    },
    {
      id: 's-phone',
      created_at: '2026-11-20T08:00:00Z',
      last_seen_at: '2026-12-03T08:00:00Z',
      ip: '10.0.0.9',
      user_agent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1',
      aal: 1,
      current: false,
    },
  ];
  revokedSessions: string[] = [];
  passwordChanges = 0;
  members: Json[] = [];
  /** Bodies posted to authkit's ownership transfer. */
  ownerTransfers: { user_id: string; previous_owner_roles: string[] }[] = [];
  invitations: Json[] = [];
  apiKeys: Json[] = [];
  timeZone = 'Africa/Addis_Ababa';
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

  /** Links in each bulk request, in order. */
  bulkSizes: number[] = [];

  /** The backend's rules for a new link: its answer, or why it was refused. */
  private createLink(b: Json): { status: number; link?: Json; error?: Json } {
    for (const name of ['destination', 'ios_destination', 'android_destination']) {
      if (b[name] != null && !/^https?:\/\//.test(b[name] as string)) {
        const message = `${name} must start with http:// or https://`;
        return { status: 422, error: { error: 'scheme_not_allowed', message } };
      }
    }
    if (b.params && this.capabilities['links.custom_params'] === false) {
      const detail = { key: 'links.custom_params' };
      const message = 'your plan has no custom parameters';
      return { status: 403, error: { error: 'capability_missing', message, detail } };
    }
    if (b.back_half && this.links.some((l) => l.back_half === b.back_half)) {
      return { status: 409, error: { error: 'conflict', message: 'this back-half is taken' } };
    }
    const max = this.limits['links.per_month'];
    if (max != null && this.links.length >= max) {
      const message = `Your plan allows ${max} new links a month.`;
      const detail = { key: 'links.per_month', limit: max };
      return { status: 403, error: { error: 'limit_reached', message, detail } };
    }
    const { utm_template_id: _t, ...fields } = b;
    void _t;
    return { status: 201, link: this.addLink(fields) };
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
      utm: {
        source: null,
        medium: null,
        campaign: null,
        term: null,
        content: null,
        id: null,
        source_platform: null,
        creative_format: null,
        marketing_tactic: null,
      },
      params: {},
      expires_at: null,
      archived: false,
      archived_at: null,
      blocked: false,
      ios_destination: null,
      android_destination: null,
      forward_query: false,
      external_id: null,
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
    qr.dynamic = qr.type === 'url' || qr.type === 'gs1_digital_link';
    this.qrCodes.unshift(qr);
    return qr;
  }

  addCampaign(fields: Json = {}): Json {
    const c = {
      id: crypto.randomUUID(),
      name: 'Campaign',
      description: null,
      starts_on: null,
      ends_on: null,
      created_by: 'u1',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      ...fields,
    };
    this.campaigns.unshift(c);
    return c;
  }

  private campaignOut(c: Json): Json {
    const count = (m: Map<unknown, string>) => [...m.values()].filter((v) => v === c.id).length;
    return { ...c, link_count: count(this.linkCampaign), page_count: count(this.pageCampaign) };
  }

  /** Answers `/campaigns` routes and the campaign report; `null` for other routes. */
  private handleCampaigns(
    route: Route,
    method: string,
    path: string,
    body: () => Json,
  ): Promise<void> | null {
    const notFound = () =>
      this.json(route, 404, { error: 'not_found', message: 'campaign not found' });
    const report = /^\/analytics\/campaigns\/([\w-]+)$/.exec(path);
    if (report && method === 'GET') {
      const c = this.campaigns.find((x) => x.id === report[1]);
      if (!c) return notFound();
      const links = this.links.filter((l) => this.linkCampaign.get(l.id as number) === c.id);
      const pages = this.pages.filter((pg) => this.pageCampaign.get(pg.id as string) === c.id);
      const counts = (clicks: number, scans: number) => ({
        clicks,
        scans,
        total: clicks + scans,
        unique_visitors: clicks + scans,
      });
      return this.json(route, 200, {
        report: 'campaign',
        period: {
          start: '2026-11-05',
          end: '2026-12-04',
          days: 30,
          time_zone: 'UTC',
          truncated: false,
        },
        filters: {},
        totals: counts(10 * links.length, 5 * links.length),
        previous: null,
        change: null,
        sections: {
          trend: [1, 2].map((d) => ({ start: `2026-12-0${d}T00:00:00+03:00`, ...counts(d, d) })),
          links: links.map((l) => ({
            value: l.id,
            short_url: l.short_url,
            title: l.title,
            ...counts(10, 5),
          })),
          utm_sources: [],
          utm_mediums: [],
          countries: [{ value: 'ET', ...counts(10, 5) }],
          device_types: [],
          pages: pages.map((pg) => ({
            value: pg.id,
            title: pg.title,
            url: `https://goto.et/${pg.slug as string}`,
            published: pg.state !== 'draft',
            views: 40,
            unique_visitors: 30,
            clicks: 10,
          })),
        },
        meta: {
          campaign: { id: c.id, name: c.name },
          pages: {
            count: pages.length,
            views: 40 * pages.length,
            unique_visitors: 30 * pages.length,
            actions: {},
            clicks: 10 * pages.length,
            ctr: pages.length ? 25 : null,
          },
        },
      });
    }
    if (!path.startsWith('/campaigns')) return null;
    if (path === '/campaigns' && method === 'GET')
      return this.json(
        route,
        200,
        this.campaigns.map((c) => this.campaignOut(c)),
      );
    if (path === '/campaigns' && method === 'POST') {
      const b = body();
      const name = ((b.name as string | undefined) ?? '').trim();
      if (this.campaigns.some((c) => (c.name as string).toLowerCase() === name.toLowerCase()))
        return this.json(route, 409, {
          error: 'conflict',
          message: 'a campaign with this name already exists',
        });
      return this.json(route, 201, this.campaignOut(this.addCampaign({ ...b, name })));
    }
    const m = /^\/campaigns\/([\w-]+)(?:\/(links|pages|qr-codes)(?:\/([\w-]+))?)?$/.exec(path);
    const c = m ? this.campaigns.find((x) => x.id === m[1]) : undefined;
    if (!m || !c) return notFound();
    const [, , part, member] = m;
    if (!part) {
      if (method === 'GET') return this.json(route, 200, this.campaignOut(c));
      if (method === 'PATCH') {
        Object.assign(c, body(), { updated_at: new Date().toISOString() });
        return this.json(route, 200, this.campaignOut(c));
      }
      if (method === 'DELETE') {
        this.campaigns = this.campaigns.filter((x) => x !== c);
        for (const [k, v] of this.linkCampaign) if (v === c.id) this.linkCampaign.delete(k);
        for (const [k, v] of this.pageCampaign) if (v === c.id) this.pageCampaign.delete(k);
        return route.fulfill({ status: 204 });
      }
    }
    if (part === 'links') {
      if (method === 'GET')
        return this.json(
          route,
          200,
          this.links.filter((l) => this.linkCampaign.get(l.id as number) === c.id),
        );
      if (method === 'POST') {
        for (const id of body().link_ids as number[]) this.linkCampaign.set(id, c.id as string);
        return this.json(route, 200, this.campaignOut(c));
      }
      if (method === 'DELETE' && member) {
        this.linkCampaign.delete(Number(member));
        return route.fulfill({ status: 204 });
      }
    }
    if (part === 'qr-codes' && method === 'GET') {
      return this.json(
        route,
        200,
        this.qrCodes.filter(
          (q) => q.link_id != null && this.linkCampaign.get(q.link_id as number) === c.id,
        ),
      );
    }
    if (part === 'pages') {
      if (method === 'GET')
        return this.json(
          route,
          200,
          this.pages
            .filter((pg) => this.pageCampaign.get(pg.id as string) === c.id)
            .map((pg) => ({ ...pg, url: `https://goto.et/${pg.slug as string}` })),
        );
      if (method === 'POST') {
        for (const id of body().page_ids as string[]) this.pageCampaign.set(id, c.id as string);
        return this.json(route, 200, this.campaignOut(c));
      }
      if (method === 'DELETE' && member) {
        this.pageCampaign.delete(member);
        return route.fulfill({ status: 204 });
      }
    }
    return null;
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
      if (this.mfaEnabled) {
        this.mfaChallenge = true;
        return this.json(route, 200, { mfa_required: true, methods: ['totp'] });
      }
      this.signedIn = true;
      this.signIns++;
      return this.json(route, 200, { authenticated: true });
    }
    if (method === 'POST' && path === '/auth/mfa/verify') {
      const { code } = req.postDataJSON() as { code: string };
      if (!this.mfaChallenge || (code !== '123456' && code !== 'rc-one-1111')) {
        return this.json(route, 400, { detail: 'Invalid or expired code.', code: 'invalid_code' });
      }
      this.mfaChallenge = false;
      this.signedIn = true;
      this.signIns++;
      return this.json(route, 200, { authenticated: true });
    }
    if (method === 'GET' && path === '/instance') {
      return this.json(route, 200, { version: '0.1.0', email_delivery: this.emailDelivery });
    }
    if (method === 'POST' && path === '/auth/verify-email') {
      const { token } = req.postDataJSON() as { token: string };
      if (token !== 'verify-token-0123456789') {
        return this.json(route, 400, {
          detail: 'Invalid or expired link.',
          code: 'invalid_or_expired_token',
        });
      }
      return this.json(route, 200, { verified: true });
    }
    if (method === 'POST' && path === '/auth/verify-email/resend') {
      this.verificationResent = (req.postDataJSON() as { email: string }).email;
      return this.json(route, 202, {
        detail: "If that address needs verifying, we've sent a new link.",
      });
    }
    if (method === 'POST' && path === '/auth/invitations/preview') {
      const { token } = req.postDataJSON() as { token: string };
      if (token !== 'good-token') {
        return this.json(route, 400, {
          detail: 'Invalid or expired link.',
          code: 'invalid_or_expired_token',
        });
      }
      return this.json(route, 200, {
        org_name: 'Invited Co',
        email: this.email,
        roles: ['editor'],
      });
    }
    if (method === 'POST' && path === '/auth/register') {
      return this.json(route, 202, { status: 'pending_verification' });
    }
    if (method === 'GET' && path === '/plans') {
      return this.json(route, 200, [
        {
          code: 'free',
          name: 'Free',
          prices: [],
          capabilities: {},
          limits: { 'links.per_month': 50 },
        },
        {
          code: 'pro',
          name: 'Pro',
          prices: [
            { currency: 'ETB', billing_period: 'month', amount_minor: 150_000 },
            { currency: 'ETB', billing_period: 'year', amount_minor: 1_500_000 },
            { currency: 'USD', billing_period: 'month', amount_minor: 2_500 },
          ],
          capabilities: { 'export.csv': true },
          limits: { 'links.per_month': 3000 },
        },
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
    if (method === 'GET' && path === '/auth/me/data')
      return this.json(route, 200, { account: { email: this.email }, tololink: { links: [] } });
    if (method === 'POST' && path === '/auth/me/delete') {
      this.accountDeleted = (route.request().postDataJSON() as { confirm: string }).confirm;
      this.signedIn = false;
      return route.fulfill({ status: 204 });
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
    if (method === 'GET' && path === '/workspaces/current/usage') {
      const dynamicQr = this.qrCodes.filter((q) => q.link_id != null).length;
      return this.json(route, 200, [
        {
          key: 'links.per_month',
          used: this.links.length,
          limit: this.limits['links.per_month'] ?? null,
        },
        { key: 'qr.dynamic.max', used: dynamicQr, limit: this.limits['qr.dynamic.max'] ?? null },
        { key: 'pages.max', used: this.pages.length, limit: this.limits['pages.max'] ?? null },
      ]);
    }
    if (method === 'GET' && path === '/workspaces/current/entitlements') {
      const id = (await req.headerValue('x-org-id')) ?? '';
      this.workspaceHeaders.push(id);
      return this.json(route, 200, {
        plan: this.plan,
        plan_until: this.planUntil,
        capabilities: this.capabilities,
        limits: this.limits,
      });
    }
    return (
      this.handleBilling(route, method, path) ??
      this.handleSettings(route, method, path) ??
      this.handleLinksAndQr(route, method, path) ??
      this.json(route, 404, {
        error: 'not_found',
        message: `No fake for ${method} ${path}`,
      })
    );
  }

  /** authkit's billing and payment routes: the subscription, its invoice, and the return page's refresh. */
  private handleBilling(route: Route, method: string, path: string): Promise<void> | null {
    const req = route.request();
    if (method === 'GET' && path === '/auth/payments/methods')
      return this.json(
        route,
        200,
        this.noPaymentMethods ? [] : [{ method: 'chapa', label: 'Chapa', refunds: true }],
      );
    if (method === 'GET' && path === '/auth/billing/subscription')
      return this.json(route, 200, this.subscription);
    if (method === 'POST' && path === '/auth/billing/subscription') {
      const { plan, interval } = req.postDataJSON() as { plan: string; interval: string };
      this.subscription = { plan_code: plan, interval, status: 'pending', currency: 'ETB' };
      return this.json(route, 201, this.subscription);
    }
    if (method === 'POST' && path === '/auth/billing/subscription/plan') {
      const { plan } = req.postDataJSON() as { plan: string };
      this.subscription = { ...this.subscription, plan_code: plan };
      return this.json(route, 200, this.subscription);
    }
    if (method === 'POST' && path === '/auth/billing/subscription/cancel') {
      this.subscription = null;
      return this.json(route, 200, { status: 'canceled' });
    }
    if (method === 'POST' && path === '/auth/billing/checkout') {
      const interval = this.subscription?.interval === 'year' ? 'year' : 'month';
      const id = `00000000-0000-4000-8000-${String(this.invoices.length + 1).padStart(12, '0')}`;
      const invoice = {
        id,
        subscription_id: id,
        currency: 'ETB',
        amount: interval === 'year' ? 1_500_000 : 150_000,
        lines: [{ description: `Pro (${interval})`, amount: 150_000, quantity: 1 }],
        status: 'open',
        provider: 'chapa',
        created_at: '2026-12-17T09:00:00Z',
        paid_at: null,
      };
      this.invoices.unshift(invoice);
      this.payment = { id, status: 'created', failure_code: null, invoice };
      // Chapa's page would be here; the customer comes straight back to the plan screen.
      return this.json(route, 200, {
        invoice,
        payment_id: id,
        payment_status: 'created',
        next_action: { type: 'redirect', url: '/settings/workspace/plan?payment=return' },
      });
    }
    if (method === 'GET' && path === '/auth/billing/invoices')
      return this.json(route, 200, this.invoices);
    if (method === 'POST' && /^\/auth\/payments\/[^/]+\/refresh$/.test(path) && this.payment) {
      const payment = this.payment;
      this.verifyCalls += 1;
      if (payment.status === 'created' && this.verifyCalls > this.chapaPendingFirst) {
        if (this.chapaPays === 'paid') {
          const invoice = payment.invoice as Json;
          payment.status = 'succeeded';
          invoice.status = 'paid';
          invoice.paid_at = '2026-12-17T09:01:00Z';
          this.plan = 'pro';
          this.planUntil =
            this.subscription?.interval === 'year'
              ? '2027-12-17T09:01:00Z'
              : '2027-01-17T09:01:00Z';
        } else if (this.chapaPays === 'failed') {
          payment.status = 'failed';
        } else {
          payment.status = 'processing';
          payment.failure_code = 'amount_mismatch';
        }
      }
      return this.json(route, 200, {
        id: payment.id,
        status: payment.status,
        failure_code: payment.failure_code,
      });
    }
    return null;
  }

  /** The members list starts with the signed-in user as Owner of every workspace. */
  private memberList(): Json[] {
    if (!this.members.length) {
      this.members.push({
        user_id: 'u1',
        email: this.email,
        display_name: null,
        roles: ['owner'],
        joined_at: '2026-12-01T08:00:00Z',
      });
    }
    return this.members;
  }

  /** `step_up_required` while {@link stepUps} lasts. */
  private stepUp(route: Route): Promise<void> | null {
    if (this.stepUps <= 0) return null;
    this.stepUps--;
    return this.json(route, 401, { detail: 'Please confirm it is you.', code: 'step_up_required' });
  }

  /** Account and workspace settings routes; `null` when the route is not one of them. */
  private handleSettings(route: Route, method: string, path: string): Promise<void> | null {
    const req = route.request();
    const body = () => req.postDataJSON() as Json;
    let m: RegExpExecArray | null;
    if (path === '/auth/me/profile') {
      if (method === 'PATCH') {
        const patch = body();
        if (typeof patch.phone === 'string' && !patch.phone.startsWith('+')) {
          return this.json(route, 422, {
            detail: 'Some profile fields are invalid.',
            code: 'invalid_input',
            errors: [{ field: 'phone', message: 'Use international format, e.g. +251911234567.' }],
          });
        }
        Object.assign(this.profile, patch);
      }
      return this.json(route, 200, this.profile);
    }
    if (path === '/auth/password/change' && method === 'POST') {
      const step = this.stepUp(route);
      if (step) return step;
      const b = body();
      if (b.current_password !== PASSWORD) {
        return this.json(route, 401, {
          detail: 'Invalid credentials.',
          code: 'invalid_credentials',
        });
      }
      this.passwordChanges++;
      return route.fulfill({ status: 204 });
    }
    if (path === '/auth/me/mfa' && method === 'GET') {
      return this.json(route, 200, {
        enabled: this.mfaEnabled,
        methods: this.mfaEnabled ? ['totp'] : [],
        available: [],
        recovery_codes_left: this.mfaEnabled ? 10 : 0,
      });
    }
    if (path === '/auth/me/mfa/totp' && method === 'POST') {
      const step = this.stepUp(route);
      if (step) return step;
      return this.json(route, 200, {
        secret: 'JBSWY3DPEHPK3PXP',
        otpauth_uri: 'otpauth://totp/ToloLink:ada?secret=JBSWY3DPEHPK3PXP',
        qr_svg: SVG,
      });
    }
    if (path === '/auth/me/mfa/totp/confirm' && method === 'POST') {
      if (body().code !== '123456') {
        return this.json(route, 400, { detail: 'Invalid or expired code.', code: 'invalid_code' });
      }
      this.mfaEnabled = true;
      return this.json(route, 200, { recovery_codes: ['rc-one-1111', 'rc-two-2222'] });
    }
    if (path === '/auth/me/mfa/totp/disable' && method === 'POST') {
      this.mfaEnabled = false;
      return route.fulfill({ status: 204 });
    }
    if (path === '/auth/me/sessions' && method === 'GET') {
      return this.json(
        route,
        200,
        this.sessions.filter((s) => !this.revokedSessions.includes(s.id as string)),
      );
    }
    if ((m = /^\/auth\/me\/sessions\/([\w-]+)$/.exec(path)) && method === 'DELETE') {
      this.revokedSessions.push(m[1]!);
      return route.fulfill({ status: 204 });
    }
    if (path === '/auth/sign-out-everywhere' && method === 'POST') {
      this.revokedSessions.push(
        ...this.sessions.filter((s) => !s.current).map((s) => s.id as string),
      );
      return route.fulfill({ status: 204 });
    }
    if (path === '/analytics/settings') {
      if (method === 'PUT') this.timeZone = body().time_zone as string;
      return this.json(route, 200, { time_zone: this.timeZone });
    }
    if ((m = /^\/auth\/orgs\/([\w-]+)$/.exec(path)) && method === 'PATCH') {
      const w = this.workspaces.find((x) => x.id === m![1]);
      if (w) w.name = body().name as string;
      return this.json(route, 200, { ...w, kind: 'default', parent_id: null, attributes: {} });
    }
    if (path === '/workspaces/current/members' && method === 'GET') {
      return this.json(route, 200, this.memberList());
    }
    if (path === '/workspaces/current/invitations' && method === 'POST') {
      const b = body();
      const max = this.limits['members.max'];
      if (max != null && this.memberList().length + this.invitations.length >= max) {
        return this.json(route, 403, {
          error: 'limit_reached',
          message: 'Your plan allows 1 member in a workspace.',
          detail: { limit: 'members.max', allowed: max },
        });
      }
      const email = (b.email as string).toLowerCase();
      this.invitations = this.invitations.filter((i) => i.email !== email);
      const inv = {
        id: crypto.randomUUID(),
        email,
        roles: [b.role],
        invited_by: 'u1',
        created_at: new Date().toISOString(),
        expires_at: '2026-12-11T08:00:00Z',
      };
      this.invitations.push(inv);
      return this.json(route, 201, {
        ...inv,
        link: this.emailDelivery ? null : `http://localhost:9000/accept-invite?token=tok-${inv.id}`,
        emailed: this.emailDelivery,
      });
    }
    if ((m = /^\/auth\/orgs\/[\w-]+\/invitations(?:\/([\w-]+))?$/.exec(path))) {
      if (method === 'GET') return this.json(route, 200, this.invitations);
      if (method === 'DELETE') {
        this.invitations = this.invitations.filter((i) => i.id !== m![1]);
        return route.fulfill({ status: 204 });
      }
    }
    if (/^\/auth\/orgs\/[\w-]+\/owner$/.test(path) && method === 'POST') {
      const to = body() as { user_id: string; previous_owner_roles: string[] };
      this.ownerTransfers.push(to);
      const list = this.memberList();
      const old = list.find((x) => (x.roles as string[]).includes('owner'));
      const next = list.find((x) => x.user_id === to.user_id);
      if (!old || !next) return this.json(route, 404, { detail: 'Not found.', code: 'not_found' });
      old.roles = to.previous_owner_roles;
      next.roles = [...(next.roles as string[]), 'owner'];
      return route.fulfill({ status: 204 });
    }
    if ((m = /^\/auth\/orgs\/[\w-]+\/members\/([\w-]+)$/.exec(path))) {
      const member = this.memberList().find((x) => x.user_id === m![1]);
      if (!member) return this.json(route, 404, { detail: 'Not found.', code: 'not_found' });
      if (method === 'PUT') {
        member.roles = body().roles;
        return this.json(route, 200, {
          user_id: member.user_id,
          roles: member.roles,
          created_at: null,
        });
      }
      if (method === 'DELETE') {
        this.members = this.members.filter((x) => x !== member);
        return route.fulfill({ status: 204 });
      }
    }
    if (path === '/auth/invitations/accept' && method === 'POST') {
      const w = this.addWorkspace('Invited Co', ['editor']);
      return this.json(route, 200, { ...w, kind: 'default', parent_id: null, attributes: {} });
    }
    if ((m = /^\/auth\/orgs\/[\w-]+\/api-keys(?:\/([\w-]+))?$/.exec(path))) {
      if (method === 'GET') return this.json(route, 200, this.apiKeys);
      if (method === 'POST') {
        const step = this.stepUp(route);
        if (step) return step;
        if (!this.capabilities.api_keys) {
          return this.json(route, 403, {
            error: 'limit_reached',
            message: 'Your plan does not include API keys.',
            detail: { capability: 'api_keys' },
          });
        }
        const b = body();
        const key = {
          id: crypto.randomUUID(),
          name: b.name,
          scopes: b.scopes,
          created_at: new Date().toISOString(),
          expires_at: null,
          last_used_at: null,
          revoked_at: null,
          created_by: 'u1',
        };
        this.apiKeys.push(key);
        return this.json(route, 201, { ...key, key: 'sk_test_secret_value' });
      }
      if (method === 'DELETE') {
        const key = this.apiKeys.find((k) => k.id === m![1]);
        if (key) key.revoked_at = new Date().toISOString();
        return route.fulfill({ status: 204 });
      }
    }
    return null;
  }

  /** Answers `/pages` routes like ToloLink's pages module; `null` for other routes. */
  private handlePages(
    route: Route,
    method: string,
    path: string,
    url: URL,
    body: () => Json,
  ): Promise<void> | null {
    if (!path.startsWith('/pages')) return null;
    const now = () => new Date().toISOString();
    const summary = (p: Json) => ({ ...p, url: `https://goto.et/${p.slug as string}` });
    if (method === 'GET' && path === '/pages/context') {
      return this.json(route, 200, {
        used: this.pages.length,
        limit: this.limits['pages.max'] ?? 1,
        custom_branding: false,
        upload_max_bytes: 5242880,
        base_url: 'https://goto.et/',
        can_edit: this.canEditPages,
      });
    }
    if (method === 'GET' && path === '/pages/slug-available') {
      const slug = (url.searchParams.get('slug') ?? '').toLowerCase();
      const taken = this.pages.some((p) => p.slug === slug);
      if (slug === 'jobs')
        return this.json(route, 200, { slug, available: false, reason: 'slug_premium' });
      return this.json(
        route,
        200,
        taken ? { slug, available: false, reason: 'slug_taken' } : { slug, available: true },
      );
    }
    if (method === 'GET' && path === '/pages')
      return this.json(route, 200, this.pages.map(summary));
    if (method === 'POST' && path === '/pages') {
      const b = body();
      const page: Json = {
        id: `p${this.pages.length + 1}`,
        title: b.title,
        slug: b.slug,
        page_type: ((b.document as Json).page_type as Json | undefined)?.id ?? '',
        state: 'draft',
        document: b.document,
        published_document: null,
        version: 0,
        published_at: null,
        updated_at: now(),
      };
      this.pages.push(page);
      return this.json(route, 201, summary(page));
    }
    const m = /^\/pages\/([\w-]+)(\/(session|draft|publish|unpublish|assets|qr))?$/.exec(path);
    const page = m ? this.pages.find((p) => p.id === m[1]) : undefined;
    if (!m || !page) return this.json(route, 404, { error: 'not_found', message: 'no such page' });
    const action = m[3];
    if (method === 'GET' && action === 'session') {
      return this.json(route, 200, {
        document: page.document,
        assets: {},
        page_url: page.published_document ? `https://goto.et/${page.slug as string}` : null,
        branding: true,
        published_document: page.published_document,
      });
    }
    if (method === 'PUT' && action === 'draft') {
      page.document = body().document;
      page.state = page.published_document ? 'changed' : 'draft';
      page.updated_at = now();
      return this.json(route, 200, summary(page));
    }
    if (method === 'POST' && action === 'publish') {
      page.published_document = page.document;
      page.state = 'published';
      page.version = (page.version as number) + 1;
      return this.json(route, 200, {
        url: `https://goto.et/${page.slug as string}`,
        page: summary(page),
      });
    }
    if (method === 'POST' && action === 'assets') {
      if (this.failUploads) return this.json(route, 500, { detail: 'storage is down' });
      this.uploads += 1;
      this.uploaded.push(
        `${String(page.id)}:${(route.request().postData() ?? '').match(/filename="([^"]+)"/)?.[1] ?? ''}`,
      );
      const id = `a_up${this.uploads}`;
      return this.json(route, 201, {
        asset_id: id,
        url: `https://goto.et/p-assets/test/${id}.png`,
        width: 1200,
        height: 800,
      });
    }
    if (method === 'GET' && action === 'qr') {
      if (!page.published_document)
        return this.json(route, 409, {
          error: 'page_not_published',
          message: 'publish the page before making its QR code',
        });
      this.qrRequests.push(url.search);
      const dark = url.searchParams.get('dark') ?? '#000000';
      return route.fulfill({
        status: 200,
        contentType: url.searchParams.get('format') === 'png' ? 'image/png' : 'image/svg+xml',
        body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><path d="M1 1h3v3H1zM6 1h3v3H6zM1 6h3v3H1z" fill="${dark}"/></svg>`,
      });
    }
    if (method === 'GET' && !action) return this.json(route, 200, summary(page));
    if (method === 'DELETE' && !action) {
      this.pages = this.pages.filter((p) => p !== page);
      return route.fulfill({ status: 204 });
    }
    return null;
  }

  /** A page's report: three days of views and clicks, two links, referrers, places, taps. */
  private pageReport(pageId: string | null) {
    const day = (d: number, views: number, clicks: number) => ({
      start: `2026-12-0${d}T00:00:00+03:00`,
      views,
      unique_visitors: views - 1,
      clicks,
    });
    const views = (value: string | null, n: number, extra: Json = {}) => ({
      value,
      views: n,
      unique_visitors: n - 1,
      ...extra,
    });
    return {
      page_id: pageId,
      period: {
        start: '2026-11-04',
        end: '2026-12-03',
        days: 30,
        time_zone: 'Africa/Addis_Ababa',
        truncated: false,
      },
      filters: { period: '30d' },
      totals: {
        views: 120,
        unique_visitors: 90,
        clicks: 48,
        ctr: 40,
        actions: { phone: 6, email: 0, share: 9, save_contact: 3 },
      },
      previous: { views: 100, unique_visitors: 80, clicks: 40, ctr: 40, actions: {} },
      change: { views: 20, unique_visitors: 12.5, clicks: 20 },
      sections: {
        trend: [day(1, 30, 10), day(2, 40, 18), day(3, 50, 20)],
        links: [
          {
            value: 1,
            url: 'https://shop.et/menu',
            short_url: 'https://tolink.et/a1',
            clicks: 30,
            unique_visitors: 25,
          },
          {
            value: 2,
            url: 'https://t.me/abebe',
            short_url: 'https://tolink.et/a2',
            clicks: 18,
            unique_visitors: 15,
          },
        ],
        referrers: [views('www.instagram.com', 70), views('t.me', 30), views(null, 20)],
        countries: [views('ET', 110), views('US', 10)],
        cities: [views('Addis Ababa', 100, { country: 'ET', region: 'Addis Ababa' })],
        device_types: [views('mobile', 105), views('desktop', 15)],
        operating_systems: [],
        browsers: [],
        utm_sources: [views(null, 70), views('qr', 35), views('instagram', 15)],
      },
      meta: {
        interval: 'day',
        attribution: 'IP geolocation by DB-IP (https://db-ip.com), CC BY 4.0',
      },
    };
  }

  /** Answers links and QR code routes; `null` when the route is not one of them. */
  private handleLinksAndQr(route: Route, method: string, path: string): Promise<void> | null {
    const req = route.request();
    const url = new URL(req.url());
    const body = () => (req.postDataJSON() ?? {}) as Json;
    let m: RegExpMatchArray | null;

    if (method === 'GET' && path === '/names/check') {
      const name = url.searchParams.get('name')!;
      const allowed = name !== 'telebirr';
      const message = allowed
        ? null
        : `"${name}" is reserved. If it is your name or brand, contact us`;
      return this.json(route, 200, { name, allowed, reason: allowed ? null : 'reserved', message });
    }
    if (method === 'GET' && path === '/utm-templates')
      return this.json(route, 200, this.utmTemplates);
    if (method === 'POST' && path === '/utm-templates') {
      const template = { ...body(), id: crypto.randomUUID(), created_at: new Date().toISOString() };
      this.utmTemplates.push(template);
      return this.json(route, 201, template);
    }

    const pages = this.handlePages(route, method, path, url, body);
    if (pages) return pages;
    const campaigns = this.handleCampaigns(route, method, path, body);
    if (campaigns) return campaigns;

    if (path === '/analytics/pages' && method === 'GET') {
      return this.json(
        route,
        200,
        url.searchParams
          .getAll('ids')
          .map((id) => ({ page_id: id, views: 42, unique_visitors: 30 })),
      );
    }
    if (path === '/analytics/pages-summary' && method === 'GET') {
      this.reportQueries.push({ report: 'pages-summary', params: url.searchParams });
      const report = this.pageReport(null);
      return this.json(route, 200, {
        ...report,
        sections: {
          trend: report.sections.trend,
          pages: [
            {
              value: 'p1',
              title: 'Abebe',
              url: 'https://goto.et/abebe',
              views: 100,
              unique_visitors: 80,
              clicks: 40,
            },
            {
              value: 'p2',
              title: 'Shop',
              url: 'https://goto.et/shop',
              views: 20,
              unique_visitors: 10,
              clicks: 8,
            },
          ],
          referrers: report.sections.referrers,
          countries: report.sections.countries,
          device_types: report.sections.device_types,
        },
        meta: { ...report.meta, pages: 3 },
      });
    }
    if ((m = /^\/analytics\/pages\/([\w-]+)$/.exec(path)) && method === 'GET') {
      this.reportQueries.push({ report: 'page', params: url.searchParams });
      return this.json(route, 200, this.pageReport(m[1]!));
    }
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
      const { status, ...answer } = this.createLink(body());
      return this.json(route, status, answer.link ?? answer.error!);
    }
    if (path === '/links/bulk' && method === 'POST') {
      const bodies = body().links as Json[];
      this.bulkSizes.push(bodies.length);
      const reserved = { error: 'alias_reserved', message: '"telebirr" is reserved' };
      const results = bodies.map((b, index) =>
        b.back_half === 'telebirr'
          ? { index, status: 422, link: null, error: reserved }
          : { index, ...this.createLink(b) },
      );
      const created = results.filter((r) => r.link).length;
      return this.json(route, 200, { results, created, failed: results.length - created });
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
        if (b.type === 'gs1_digital_link') {
          const content = b.content as Record<string, string>;
          const code = `01/${content.gtin!.padStart(14, '0')}${content.lot ? `/10/${content.lot}` : ''}`;
          Object.assign(link, { kind: 'gs1', back_half: code, domain: 'gs1.et' });
          link.short_url = encoded = `https://gs1.et/${code}`;
        }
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
