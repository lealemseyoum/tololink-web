# tololink-pages

A host-agnostic page builder engine with two jobs:

1. **The block editor**: a standalone web app for building pages from blocks, with no backend
   or sign-in of its own. It loads and saves through a host API ([docs/editor-host-api.md](docs/editor-host-api.md)).
2. **Static pages**: turning a page document into static files, and the serving layout for them.

Pages owns page types, templates, the block registry and schemas, the page document format
and its migrations, validation, themes and rendering. It has **no users, sign-in, database,
plans, quotas or short links**. A host app (ToloLink first) owns those, stores the documents,
and talks to Pages through the contract below. The transport (HTTP or gRPC) is decided
later; the engine is plain functions and each transport is a thin adapter.

Design: [plan](https://claude.ai/artifact/8sT2h1V5uUpG9wunK1wCDj), [ADR 0001](docs/adr/0001-architecture.md).

## Contract

| Operation | In | Out |
|---|---|---|
| `getCatalog` | | page types, templates, blocks with JSON Schemas, catalog version |
| `createFromTemplate` | `template_id` | a new page document |
| `validate` | document | `{ok: true, doc}` or `{ok: false, errors: [{path, block_id, message}]}` |
| `migrate` | document of any `schema_version` | the document at the current version |
| `extractLinks` | document | `[{key, url, block_id, item_id?}]`: every outbound link on the published page |
| `publish` | `site`, `slug`, `page_id`, `version`, `document`, `links`, `assets`, `options` | `{url, build, files}` |
| `unpublish` | `site`, `slug` | |

**Link resolution hook.** The host calls `extractLinks`, decides what each URL becomes, and
passes `links` (key to URL) to `publish`. A key without an entry keeps its original URL,
unless `options.require_links` is set, in which case publish fails with `missing_link`.
ToloLink will replace every link with a short link; another host may pass nothing.

**Images.** The host uploads and stores them; documents refer to them by asset id and
`publish` gets their public URLs in `assets`.

**Events.** If `options.beacon_url` is set, published pages send beacons there:
`{"page_id", "version", "action", "key"}` with action `view`, `phone`, `email`, `share` or
`save_contact` (`navigator.sendBeacon`, JSON body). Outbound link clicks are the host's to
count (for example through its short links). Pages stores nothing.

`createEngine(config)` in `apps/renderer` implements the contract; `apps/renderer/src/cli.ts`
is the first adapter.

## Layout

| Path | What it is |
|---|---|
| `packages/core` | zod schemas (document, blocks, rich text), page types and templates (`definitions/*.json`), `validate`, `migrate`, `extractLinks`, `createFromTemplate`, vCard 3.0 |
| `packages/blocks` | One `Render.vue` per block, `PageView`, theme tokens, `styles/pages.css` (mobile first, container queries) |
| `packages/fixtures` | Page documents with expectations: the contract tests for Pages and for hosts |
| `apps/renderer` | The engine: publish/unpublish to static files, Vue SSR, CLI adapter |
| `apps/editor` | The editor web app, its `EditorHost` interface, the HTTP host adapter and a local demo host |
| `deploy/nginx` | Web server configuration for serving a site from the pages volume |

## Serving

```
<root>/pages/<page_id>/<version>-<build>/index.html (+ contact.vcf)   immutable, last 3 kept
<root>/sites/<site>/<slug> -> ../../pages/<page_id>/<version>-<build>   swapped atomically
```

Sites are configured when Pages is deployed (`PAGES_SITES`, e.g.
`{"tolink":{"base_url":"https://tolink.et/p/"}}`); `deploy/nginx/pages-site.conf` serves one.
The volume is a cache: the host can republish everything from its stored documents.

## Adding things

| To add | Where |
|---|---|
| A template | One JSON file in `packages/core/definitions/templates/` and one import in `catalog.ts` |
| A page type from existing blocks | One page-type JSON file and one template |
| A block | `defineBlock` in `packages/core/src/blocks/definitions.ts`, `Render.vue` in `packages/blocks`, one `registerBlock` line, a fixture |
| A block version | Bump `version`, add a `migrations` entry |

## Develop

Node 22 and pnpm 10 (`corepack enable`).

```sh
pnpm install
pnpm test && pnpm typecheck && pnpm build
pnpm --filter @tololink-pages/renderer render-fixture business-card ./out   # render a fixture
pnpm --filter @tololink-pages/editor dev                                    # http://localhost:5173/ (local demo host; ?template=card_classic&reset)
```
