# Embedding Pages in a host app

A host app (ToloLink first) runs Pages in two pieces:

1. **The editor plugin** (`@tololink-pages/editor-plugin`) inside its own Vue + shadcn-vue
   front end: the pages list, template picker, setup step and editor, as routes of the host's
   router, talking to the host only through `PagesHost` and `EditorHost`.
2. **The renderer's HTTP API** (`tololink-web-renderer` image, `serve`) on the host's
   internal network: the host's backend calls it to validate, extract links, publish and
   unpublish. Host nginx serves what it writes (`deploy/nginx/pages-site.conf`).

The host owns everything else: users, sign-in, workspaces, storage of documents and images,
slugs, plan limits, short links and analytics (ADR 0001).

## Versions

Pages is released with tololink-web: its tag `v<version>` makes the dashboard image (with the
editor bundled) and `ghcr.io/lealemseyoum/tololink-web-renderer:<version>`. Every Pages `package.json` carries the dashboard's version (the
release checks it). Up to 0.2.0 these came from the tololink-pages repository (images
`tololink-pages-renderer` and `tololink-pages-web`), which also
published the plugin as a git tag.

## 1. The editor plugin

### Install

In tololink-web the dashboard links it from this repository
(`"@tololink-pages/editor-plugin": "file:../pages/packages/editor-plugin"`, built first) and
dedupes `vue`, `vue-router`, `reka-ui`, `@lucide/vue` and `vue-sonner` in Vite.

The tag holds only the built package, so npm installs it without building anything. The
repository is private: the machine running `npm install` needs read access to it (an SSH key
or a token in the git URL, the same as for any private git dependency).

Peer dependencies, which the host already has: `vue ^3.5`, `vue-router ^5`, `reka-ui ^2.12`,
`@lucide/vue ^1.93` and `vue-sonner ^2.1`. Everything else (the page engine, block components, rich text editor,
drag and drop, fonts) is bundled.

### Set up

```ts
// src/plugins/pages.ts
import type { App } from "vue";
import { TololinkPages } from "@tololink-pages/editor-plugin";
import "@tololink-pages/editor-plugin/style.css";
import "@tololink-pages/editor-plugin/fonts.css";
import { createToloLinkPagesHost } from "src/features/pages/host";

export default ({ app }: { app: App }) => {
  app.use(TololinkPages, { host: createToloLinkPagesHost({ api: currentPagesApi, upgrade: openPlans }) });
};
```

The plugin only provides the host to its screens. It does **not** set theme colours, create a
router, mount anything, or style `html`, `body` or `:root`. It needs the host's shadcn-vue setup:
Tailwind v4 with the shadcn colour variables, told to scan the plugin for classes
(`@source '../../pages/packages/editor-plugin/src';` in the host's CSS), and a vue-sonner
`<Toaster />` (or a `notify` hook on the host, below).

### Routes

```ts
import { pagesRoutes } from "@tololink-pages/editor-plugin";

const { inLayout, fullScreen } = pagesRoutes();

const routes = [
  { path: "/", component: () => import("layouts/DashboardLayout.vue"), children: [...ownRoutes, ...inLayout] },
  { path: "/", children: fullScreen }, // the editor brings its own top bar
];
```

| Name | Path (relative) | Where | Screen |
| --- | --- | --- | --- |
| `pages-list` | `pages` | inLayout | Pages: cards, search, publish state, "N of M pages used" |
| `pages-templates` | `pages/new?type=<page_type>` | inLayout | Template picker, "Start from scratch" |
| `pages-setup` | `pages/new/setup?template=<id>` or `?blank=<page_type>` | inLayout | Name and address; creates the page |
| `pages-edit` | `pages/:pageId/:tab` (`build`, `design`, `settings`) | fullScreen | The editor |
| | `pages/:pageId` | fullScreen | Redirects to the Build tab |

Paths have no leading slash, so they work as children of any parent route; the host's
guards (sign-in, workspace) apply as for its own routes. `pagesRoutes({ basePath, routeNamePrefix })`
changes the base path (default `pages`) and the name prefix (default `pages-`); pass the same
`routeNamePrefix` to the plugin. Link to the screens by name, e.g. "Create new → Page" is
`{ name: "pages-templates" }`.

### The host contract

`src/contract.ts` in the package (exported as types) is the reference. In short:

```ts
interface PagesHost {
  getContext(): Promise<PagesContext>;          // limits, can_edit, upload size, base_url
  list(): Promise<PageSummary[]>;
  create(input: { title; slug; document }): Promise<PageSummary>;
  rename(id, { title?, slug? }): Promise<PageSummary>;
  remove(id): Promise<void>;
  checkSlug(slug, pageId?): Promise<SlugCheck>;
  unpublish(id): Promise<PageSummary>;
  editorHost(id): EditorHost;                   // load, save, publish, upload (one page)
  upgrade?(reason): void;                       // "pages.max": open the plan page
  notify?(message, kind): void;                 // default: a vue-sonner toast
  analyticsRoute?(id): RouteLocation;           // adds "Analytics" to a page's menu
}
```

- **Errors.** Reject with an `Error`; the screens show its `message` (under the form when
  creating or renaming, as a notification otherwise). ToloLink's `ApiError` works as is.
- **Plan limits.** `getContext()` drives the UI only: the usage label, the Create button
  turning into "Upgrade for more pages", and the setup step refusing to create. The host's API
  must enforce the same limits.
- **Roles.** With `can_edit: false` the list hides create, rename, unpublish and delete, and the
  editor opens as "View only": nothing is saved or published.
- **Creating.** The plugin builds the document (from a template or a blank page type, with
  the page name as its SEO title) and calls `create({ title, slug, document })`.
- **Slugs.** The setup step suggests a slug from the name, checks the format (3 to 64 of
  `a-z 0-9 - _`, the same rule as the renderer) and then asks `checkSlug`, debounced.
- **Thumbnails.** The list renders each `PageSummary.document`; pass `assets` (asset id → URL)
  to show its images too.

`createLocalPagesHost({ storage, baseUrl, limit, canEdit, uploadMaxBytes })` is the
browser-storage host the standalone app uses. With an in-memory `storage` it is a fake host for
a host app's own tests.

### Styles and theme

`style.css` is scoped: every rule is under `.tlp-root` (the root of every Pages screen, and its
dialogs and menus) or a Vue scoped attribute; the build fails otherwise
(`packages/editor-plugin/scripts/check-dist.mjs`). Colours come from the host:

| Variable | Default |
| --- | --- |
| `--ed-primary` | `--tlp-primary`, else the host's shadcn `--primary` |
| `--ed-canvas` | `--tlp-canvas`, else the host's `--muted` |
| `--ed-card` | `--tlp-card`, else the host's `--card` |
| `--ed-text`, `--ed-border`, `--ed-muted`, `--ed-radius` | `--tlp-text`, `--tlp-border`, `--tlp-muted`, `--tlp-radius` |

So a host gets its own brand colour with no setup, and can tune Pages with `--tlp-*`
variables, for example `.tlp-root { --tlp-canvas: #f7f8fa; }`. Buttons and inputs are shadcn-vue
components (copied into `src/ui`) that use the host's Tailwind theme. Published pages keep their
own themes (`pages.css`, `--page-*`): that is the customer's brand, not the host's.

`fonts.css` registers the page fonts (Noto Sans and Noto Serif, Latin and Ethiopic) for the
preview. The host's bundler copies the font files from the package.

## 2. The renderer HTTP API

Run the renderer image with `serve`:

```yaml
pages-renderer:
  image: ghcr.io/lealemseyoum/tololink-web-renderer:<version>
  command: ["serve", "--port", "8090"]
  environment:
    PAGES_ROOT: /srv/pages
    PAGES_SITES: '{"tolink":{"base_url":"https://goto.et/","name":"ToloLink"}}'
    # PAGES_API_TOKEN: optional; then send "Authorization: Bearer <token>"
  volumes: [pages:/srv/pages]
  networks: [private]   # never publish this port
```

| Request | Body | Response |
| --- | --- | --- |
| `GET /healthz` | | `{ok, build}` (no token needed) |
| `GET /v1/catalog` | | page types, templates, blocks with JSON Schemas |
| `POST /v1/validate` | `{document}` | `{ok: true, document}` (migrated) or `{ok: false, errors: [{path, block_id?, message}]}` |
| `POST /v1/extract-links` | `{document}` | `{links: [{key, url, block_id, item_id?}]}` |
| `POST /v1/publish` | `{site, slug, page_id, version, document, links, assets, options}` | `{url, build, files}` |
| `POST /v1/unpublish` | `{site, slug}` | `204` (a missing page is not an error) |

The operations are the engine contract in the [README](../README.md#contract). Errors are JSON
`{error, message, errors?}`:

| Status | `error` |
| --- | --- |
| 400 | `bad_request`: not JSON, or a required field missing or of the wrong type |
| 401 | `unauthorized`: `PAGES_API_TOKEN` is set and the bearer token is wrong |
| 404, 405, 413, 415 | `not_found`, `method_not_allowed`, `too_large` (over 4 MB), `unsupported_media_type` |
| 422 | the engine's code: `invalid_document` (with `errors`), `invalid_input`, `missing_link`, `unknown_site` |
| 500 | `internal_error`; the renderer logs the cause |

Each request is logged as one line (method, path, status, time). The server is stateless; the
pages volume is its only state, read by host nginx, which serves
the site address. Publishing the same slug again replaces the page atomically; old renders are kept for
rollback ([delivery.md](delivery.md)).

Locally: `docker compose --profile api up --build renderer-api` serves it on
`http://localhost:8090/`.
