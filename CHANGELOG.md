# Changelog

Releases are tags `v<version>`; each makes the editor plugin (tag `editor-plugin-v<version>`)
and the Docker images at that version ([docs/embedding.md](docs/embedding.md#versions)).

## 0.2.0

For hosting the editor inside ToloLink's dashboard.

- **Editor plugin** `@tololink-pages/editor-plugin`: the editor as a Vue plugin
  (`app.use(TololinkPages, { host })`) built as a library (ESM, `style.css`, `fonts.css`, one
  `index.d.ts`), with `vue`, `vue-router`, `quasar` and `@quasar/extras` as peer dependencies.
  It installs no Quasar, sets no brand and creates no router.
- **Routes** from `pagesRoutes()`, relative and named `pages-list`, `pages-templates`,
  `pages-setup`, `pages-edit`, split into `inLayout` and `fullScreen` lists.
- **`PagesHost`** (`getContext`, `list`, `create`, `rename`, `remove`, `checkSlug`,
  `unpublish`, `editorHost`, optional `upgrade`, `notify`, `analyticsRoute`). The pages list,
  template picker and setup step use it instead of browser storage. `EditorHost` is unchanged.
- **New in the screens:** page address (slug) at the setup step, suggested from the name and
  checked with the host; plan usage and the limit state; rename (name and address), unpublish
  and copy link in the pages list; a view-only editor for members who can't edit.
- **Theming:** editor CSS scoped under `.tlp-root`, colours from the host's Quasar brand or
  `--tlp-*` variables, dark mode.
- **Renderer HTTP API** (`serve`): `GET /v1/catalog`, `POST /v1/validate`,
  `/v1/extract-links`, `/v1/publish`, `/v1/unpublish`, `GET /healthz`; optional bearer token
  (`PAGES_API_TOKEN`).
- **Standalone app** (`apps/editor`) is a thin shell around the plugin; its screens moved to
  `/pages`, `/pages/new`, `/pages/new/setup` (old addresses redirect).
- Release workflow: tag `v<version>` publishes the plugin tag and a GitHub release.

## 0.1.0

The engine, the block library, four page types, the renderer CLI, the standalone editor and
the Docker images.
