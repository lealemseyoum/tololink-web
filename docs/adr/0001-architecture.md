# ADR 0001: Pages is a host-agnostic engine

Status: accepted, 2026-12-09 (Lealem). Replaces the first draft, which put the backend in tololink.

## Decision

- **Two jobs only:** the block editor, and rendering page documents to static files with the
  serving layout for them. No users, sign-in, database, plans, quotas or short-link logic.
- **Pages owns** page types, templates, block registry and schemas (zod 4), the page document
  format and its migrations, validation, themes, rendering (Vue SSR) and vCard files.
- **The host owns** users, permissions, document storage, slugs, quotas, short links, image
  storage and analytics. It talks to Pages through the contract in the README.
- **Transport later.** The engine is plain functions (`createEngine`); a CLI adapter exists, and
  HTTP or gRPC adapters will translate inputs and errors only.
- **Link resolution hook:** `extractLinks` lists outbound links; the host returns replacements in
  `links`; `require_links` makes a missing one fail the publish.
- **Editor delivery:** a standalone web app with no backend or sign-in of its own (revised
  2026-12-09; replaces iframe plus `postMessage`). It depends only on the `EditorHost` interface.
  The shipped adapter calls a small host API ([editor-host-api.md](../editor-host-api.md)) with
  the address, page id and a short-lived token the host puts in the URL fragment. Without them
  it runs against a local demo host. How a host integrates it (link, new tab, embed) is the
  host's choice.
- **Static pages:** files keyed by page id, live link `sites/<site>/<slug>` swapped atomically,
  last 3 renders kept. One small script (share and beacons), no cookies.
- **Unknown blocks** are skipped on published pages and shown as a placeholder in the editor.
- **MVP:** Link-in-bio and Business Card first, then Products & Services and Campaign Landing
  Page. WhatsApp and Telegram are a later feature.

## Consequences

- Pages can serve any host; ToloLink is one configured site (`tolink.et/p/`).
- A change to a block component, the base CSS or the page shell changes the render build; the
  host republishes pages built by an older one.
