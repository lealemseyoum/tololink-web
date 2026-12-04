# ToloLink dashboard

The web app at app.tololink.com: Vue 3, TypeScript and [Quasar](https://quasar.dev) (Quasar CLI with
Vite), with [TanStack Query](https://tanstack.com/query) for server data, Pinia for UI state only,
and ECharts (`vue-echarts`) for charts.

## Commands

| Command              | What it does                                                                        |
| -------------------- | ----------------------------------------------------------------------------------- |
| `npm run dev`        | Dev server on :9000; `/api` is proxied to `TOLOLINK_API_URL`                        |
| `npm run build`      | Production build in `dist/spa` (history mode: serve `index.html` for unknown paths) |
| `npm run lint`       | Prettier + ESLint, fixing what they can                                             |
| `npm run lint:check` | The same, without changes (CI)                                                      |
| `npm run typecheck`  | `vue-tsc`                                                                           |
| `npm test`           | Unit tests (Vitest, jsdom), `test/unit/`                                            |
| `npm run test:e2e`   | End-to-end tests (Playwright, Chromium), `e2e/`, API mocked                         |
| `npm run api:fetch`  | Save the running backend's OpenAPI document to `openapi/`                           |
| `npm run api:types`  | Regenerate `src/api/schema.d.ts` from `openapi/tololink.openapi.json`               |

The first Playwright run needs a browser: `npx playwright install chromium`.

## Layout

```
src/
  api/           typed client (openapi-fetch), ApiError, the QueryClient, generated schema.d.ts
  router/        routes and the navigation guard (sign-in and workspace rules, unit-tested)
  layouts/       AuthLayout (sign-in pages) and DashboardLayout (header, workspace switcher, nav)
  features/      one folder per backend area: api.ts, queries.ts, pages/, components/, routes.ts
    auth/        sign-in, registration, sign-out, the current user
    workspaces/  workspace list, switcher, creation, roles (Owner > Admin > Editor > Viewer)
    billing/     plans and the workspace's entitlements
    links/ qr/ campaigns/ analytics/ settings/
  shared/        small helpers and components used by several features
```

## Conventions

- **Server data goes through TanStack Query**, never into Pinia. Keys of workspace data start with
  `['ws', workspaceId, ...]` (`wsKey`), so switching workspaces never shows another workspace's cache.
- **The workspace is explicit**: API functions take the workspace id and send it as `X-Org-Id`
  (`inWorkspace(id)`); there is no hidden global header.
- **Errors**: every non-2xx answer is thrown as `ApiError` (`status`, `code`, `message`,
  `fieldErrors`), whichever of the backend's three error shapes it came in. A 401 anywhere sends the
  user to sign-in.
- **Roles** only hide actions in the UI; the backend enforces them.
- The API types are generated, never edited. When the backend changes: `npm run api:fetch` against a
  running backend (or copy its `/api/v1/openapi.json`), then `npm run api:types`, and commit both.
  CI fails when `schema.d.ts` does not match the saved document.
- No admin or staff features: platform administration is a separate application.
