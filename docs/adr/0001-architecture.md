# ADR 0001: Pages architecture

Status: accepted, 2026-12-09 (Lealem)

## Decision

- **One backend.** The `pages` module in tololink owns page types, templates and block schemas
  (served by `GET /api/v1/pages/catalog`), pages and versions, validation, publishing, assets,
  short links and analytics. This repository has no database and no auth.
- **Static published pages.** On publish, tololink queues a job on the Redis Stream
  `pages:render`; the Node render worker renders the page with Vue SSR, using the same
  `Render.vue` components as the editor preview, and writes `index.html` (and `contact.vcf`)
  to the pages volume. Host nginx serves `https://tolink.et/p/<slug>` from it.
- **Files by page id, live link by host and slug**, swapped atomically; the last 3 renders are kept.
  Slugs are fixed after the first publish.
- **Every button is a ToloLink short link** created by tololink at publish (one per button, reused on
  republish, counted in `links.per_month`). Publishing fails if a button has no short link
  (`MissingLinkError`): a published page never links to a raw destination.
- **One beacon** (`/p/_e`) for views, phone, email, share and save contact. It is the only script on a page.
- **Only the backend knows old schema versions**; this repository always receives the latest.
- **Unknown blocks** are skipped on published pages and shown as a placeholder in the editor.
- **Editor at `app.tololink.com/pages/`**, same origin as the dashboard and API; its preview iframe
  is sandboxed without `allow-same-origin` and receives the document by `postMessage`.
- **MVP scope:** Link-in-bio and Business Card first, then Products & Services and Campaign Landing Page.
  WhatsApp and Telegram are a later feature.

## Consequences

- A Node runtime joins the VPS (one compose service), off the request path: if it stops,
  publishing waits but live pages stay up.
- Changing a block component, the base CSS or the page shell needs a re-render of all pages
  (a new `PAGES_RENDER_BUILD`; tololink re-queues pages built by an older one).
