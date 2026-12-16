# Pages

A library of the ToloLink dashboard (`../app`), not an app of its own: the dashboard bundles its
editor plugin, and one small server-side renderer publishes pages. It was the tololink-pages
repository up to 0.2.0. One version for the dashboard and Pages (`../README.md`).

A host-agnostic page builder engine with two jobs:

1. **The block editor**: a Vue 3 + shadcn-vue plugin (`@tololink-pages/editor-plugin`) that a host app
   mounts in its own router ([docs/embedding.md](docs/embedding.md)): ToloLink's dashboard,
   which bundles it.
2. **Static pages**: turning a page document into static files, and the serving layout for them.

Pages owns page types, templates, the block registry and schemas, the page document format
and its migrations, validation, themes and rendering. It has **no users, sign-in, database,
plans, quotas or short links**. A host app (ToloLink first) owns those, stores the documents,
and talks to Pages through the contract below. The engine is plain functions; the renderer
exposes them as a CLI and as an HTTP API for the host's backend (`serve`,
[docs/embedding.md](docs/embedding.md#2-the-renderer-http-api)).

Design: [plan](https://claude.ai/artifact/8sT2h1V5uUpG9wunK1wCDj), [ADR 0001](docs/adr/0001-architecture.md),
[styling conventions](docs/styling.md), [rendering and versioning](docs/rendering.md),
[CSS and asset delivery](docs/delivery.md), [Telegram and WhatsApp links](docs/messaging.md),
[embedding in a host app](docs/embedding.md), [changelog](CHANGELOG.md).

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
`publish` gets them in `assets`: either a public URL, or
`{url, width, height, variants: [{url, width}]}`. With sizes and resized copies, published
images get `srcset`, `sizes` and `width`/`height` (no layout shift) and the sharing image gets
`og:image:width`/`height`.

**Untrusted input.** `publish` treats the host's `links`, `assets` and `options` like the
document: every URL in them (link replacements, image URLs and variants, `beacon_url`) must be
an absolute `http(s)` URL, and asset ids must be valid ids. Anything else fails with
`invalid_input` and the path of each bad field, before anything is rendered. The block
components check URLs again, so even a direct render never puts `javascript:`, `data:` or
another scheme into an `href` or `src`.

**Stylesheet.** Pages link one shared, content-hashed stylesheet under the site's
`assets_url`; `options.standalone: true` inlines it instead, for a page used as a single file.
See [docs/delivery.md](docs/delivery.md) for caching and what updates do to live pages.

**Search and sharing.** Every page has a title, description, canonical URL, Open Graph and
Twitter tags, `lang="am"` for Amharic titles, and schema.org `ProfilePage` data built from the
profile, contact and social blocks.

**Events.** If `options.beacon_url` is set, published pages send beacons there:
`{"page_id", "version", "action", "key", "ref"}` with action `view`, `phone`, `email`, `share` or
`save_contact` and `ref` the page's `document.referrer` (`navigator.sendBeacon`, JSON body). Outbound link clicks are the host's to
count (for example through its short links). Pages stores nothing.

`createEngine(config)` in `apps/renderer` implements the contract; `apps/renderer/src/cli.ts`
(command line) and `apps/renderer/src/http.ts` (`serve`: `/v1/catalog`, `/v1/validate`,
`/v1/extract-links`, `/v1/publish`, `/v1/unpublish`) are its adapters.

## Layout

| Path | What it is |
|---|---|
| `packages/core` | zod schemas (document, blocks, rich text), page types and templates (`definitions/*.json`), `validate`, `migrate`, `extractLinks`, `createFromTemplate`, `createBlank`, vCard 3.0 |
| `packages/blocks` | One `Render.vue` per block, `PageView`, theme tokens, `styles/pages.css` (mobile first, container queries) |
| `packages/fixtures` | Page documents with expectations: the contract tests for Pages and for hosts |
| `apps/renderer` | The engine: publish/unpublish to static files, Vue SSR, CLI and HTTP adapters |
| `packages/editor-plugin` | The editor as a Vue plugin with routes (shadcn-vue components): pages list, template picker, setup, Build/Design/Settings tabs ([docs/editor.md](docs/editor.md)). It reads and writes pages only through `PagesHost` and `EditorHost`; built as a library for host apps ([docs/embedding.md](docs/embedding.md)) |
| `deploy/nginx` | Host nginx configuration for serving the published pages |
| `Dockerfile` | The renderer image (`tololink-web-renderer`); tololink-web's release publishes it |

## Serving

```
<root>/pages/<page_id>/<version>-<build>/index.html (+ contact.vcf)   immutable, last 3 kept
<root>/sites/<site>/<slug> -> ../../pages/<page_id>/<version>-<build>   swapped atomically
<root>/assets/pages.<hash>.css                                         shared stylesheet, cached for good
<root>/assets/fonts/<name>.<hash>.woff2                                 shared fonts, cached for good
```

Fonts are self-hosted (Noto Sans and Noto Serif, each with its Ethiopic sibling; the
Ethiopic file only downloads for Ethiopic text). The renderer installs them on its first
publish. A site's `assets_url` (default `base_url + "_assets/"`) is where `<root>/assets/` is
served. Themes can also pick the device font, which loads nothing.

Sites are configured when Pages is deployed (`PAGES_SITES`, e.g.
`{"tolink":{"base_url":"https://tolink.et/p/","name":"ToloLink","favicon_url":"https://tolink.et/favicon.png"}}`;
`name` becomes `og:site_name` and `favicon_url` the pages' icon, both optional);
`deploy/nginx/pages-site.conf` serves one.

**Metadata.** Every page gets title, description, canonical URL, Open Graph (type `profile` for
link-in-bio and business cards, `website` otherwise; image with size and alt text), the X card
type (X reads the Open Graph tags for the rest), `robots` (`noindex, nofollow` when
`seo.noindex`), `lang` from `seo.language` (`auto` guesses Amharic or English from the title),
and schema.org data for profile pages. The first image among the first three blocks loads
eagerly with high priority; every other image is lazy.
The volume is a cache: the host can republish everything from its stored documents.

## Page types and blocks

| Page type | Template | Required | Notes |
|---|---|---|---|
| Link-in-bio (`link_in_bio`) | Classic | profile | Narrow column |
| Digital business card (`business_card`) | Classic card | profile, contact, save contact | vCard at `<page>/contact.vcf` |
| Products & services (`products_services`) | Shop grid | products and services | Medium width; no cart or checkout |
| Campaign landing page (`campaign`) | Launch | hero | Wide; multi-column sections |

Blocks: profile, hero, heading, text, image, button, link list, products and services,
highlights, gallery, contact, location, social links, Telegram button, WhatsApp button, divider, save contact, share. Blocks
are mobile first. Each block's "wider screens" settings (columns, hero image beside the text,
profile side by side, image shape) apply when its column is wide enough, using container
queries, so the editor preview and the published page match. Product and highlight grids use
one column on phones, two from 480 px of column width and three from 768 px when the block
asks for three. Galleries start at two columns. Location links to a map search for the
address (or a map link the user gives) instead of embedding a map.

## Adding things

| To add | Where |
|---|---|
| A template | One JSON file in `packages/core/definitions/templates/` and one import in `catalog.ts` |
| A page type from existing blocks | One page-type JSON file and one template |
| A block | `defineBlock` in `packages/core/src/blocks/definitions.ts`, `Render.vue` in `packages/blocks`, a section in `pages.css` ([styling](docs/styling.md#styling-a-new-block)), one `registerBlock` line, a fixture |
| A block version | Bump `version`, add a `migrations` entry |

## Deploy

Only the renderer runs on a server: `tololink-web-renderer`, built from this folder's
`Dockerfile` and pushed by tololink-web's release (tag `v<version>`) at the dashboard's version.
ToloLink's backend calls its HTTP API to publish; it writes static files that host nginx serves at
`tolink.et/p/` with `deploy/nginx/pages-site.conf`, which the image carries with the CSP hash
filled in. ToloLink's `deploy/prod/deploy.sh --web <version>` deploys it with the dashboard.

Why a server-side renderer: published pages must be rendered on the server from documents it has
validated (blocks are Vue components, so that needs Node). HTML sent by a browser could be anything.

## Develop

Node 22 and pnpm 10 (`corepack enable`).

```sh
pnpm install
pnpm test && pnpm typecheck && pnpm build
pnpm --filter @tololink-pages/renderer render-fixture business-card ./out   # render a fixture
pnpm build && pnpm e2e    # browser tests at phone, tablet and desktop widths (Playwright)
```

`pnpm e2e` drives the built editor, and publishes every fixture and serves it with the nginx
routes and CSP (`e2e/serve-pages.mjs`), then checks layout, fonts, beacons and sharing at
375, 768 and 1280 px. CI runs it and keeps the screenshots as an artifact.
