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

export class FakeApi {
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
        capabilities: { 'export.csv': true, 'qr.logo': false },
        limits: { 'links.per_month': 50 },
      });
    }
    return this.json(route, 404, { error: 'not_found', message: `No fake for ${method} ${path}` });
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
