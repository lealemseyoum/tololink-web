# tololink-pages

Frontend half of ToloLink Pages: the block library, the editor and the render worker that
turns published pages into static files. All business logic (page types, templates, block
schemas, validation, publishing, short links, quota, analytics) lives in the `pages` module
of [tololink](https://github.com/lealemseyoum/tololink); this repository has no database and
no auth of its own.

Design: [ToloLink Pages: architecture and MVP plan](https://claude.ai/artifact/8sT2h1V5uUpG9wunK1wCDj)
and [ADR 0001](docs/adr/0001-architecture.md).

## Layout

| Path | What it is |
|---|---|
| `packages/blocks` | Page document types, the frontend block registry, one folder per block (`Render.vue`), `PageView.vue`, theme tokens and `styles/pages.css`. Used by both apps. |
| `packages/fixtures` | Page documents that are the contract between the repositories (see its README). |
| `apps/editor` | The editor SPA, served at `https://app.tololink.com/pages/`. `preview.html` is the sandboxed preview iframe. |
| `apps/render-worker` | Node worker: reads jobs from the Redis Stream `pages:render`, renders with Vue SSR, writes static files, replies on `pages:render-results`. |

## Where things are served

| URL | Served by | From |
|---|---|---|
| `https://app.tololink.com/pages/` | host nginx | `apps/editor/dist` |
| `https://tolink.et/p/<slug>` | host nginx | pages volume, `by-host/tolink.et/<slug>/index.html` |
| `https://tolink.et/p/<slug>/contact.vcf` | host nginx | same directory (business cards) |
| `https://tolink.et/p/_e` | tololink api | beacon for views, phone, email, share, save contact |
| `https://tolink.et/<code>` | cpplink | every button on a page is a ToloLink short link |

Pages volume layout (written only by the render worker; a cache that can be rebuilt from the database):

```
pages/<page_id>/<version>-<build>/index.html   immutable, last 3 kept
by-host/<host>/<slug> -> ../../pages/<page_id>/<version>-<build>   swapped atomically
```

nginx notes for deployment (tololink's `deploy/nginx`, later):
- `/pages/assets/` needs `Access-Control-Allow-Origin: *`: the preview iframe is sandboxed
  without `allow-same-origin`, so it loads its script and CSS with CORS.
- Published pages: `script-src` allows only the beacon's hash (`BEACON_SCRIPT_CSP_HASH` in
  `apps/render-worker/src/html.ts`); no cookies are ever set on `tolink.et`.

## Develop

Node 22 and pnpm 10 (`corepack enable`).

```sh
pnpm install
pnpm test          # Vitest in every package
pnpm typecheck     # vue-tsc
pnpm build
pnpm --filter @tololink-pages/editor dev                                   # editor on http://localhost:5173/pages/
pnpm --filter @tololink-pages/render-worker render-fixture amharic ./out   # render a fixture to ./out
```

The render worker reads `REDIS_URL`, `PAGES_ROOT` (default `/srv/pages`), `PAGES_RENDER_BUILD`
(the release, so older renders are re-rendered) and `PAGES_WORKER_NAME`.

## Adding a block

1. tololink: Pydantic props model, defaults, version and allowed page types in the backend registry.
2. here: `packages/blocks/src/blocks/<type>/Render.vue`, one `registerBlock` line in `src/index.ts`,
   an `Editor.vue` only if the schema-driven form can't edit it, and a fixture that uses it.

Templates and page types are backend JSON files only; nothing changes here.
