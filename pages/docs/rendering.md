# Rendering and versioning

How a page document becomes a published HTML file, and how published pages stay stable while
Pages changes. Styling: [styling.md](styling.md). CSS and caching: [delivery.md](delivery.md).

## Pipeline

`publish()` in `apps/renderer/src/engine.ts` runs these steps in order. Each step either
passes on a checked value or stops the publish with a `PublishError` whose `code` and
`errors[].path` say what failed; nothing is written until every step has passed.

| Step | Where | Fails with |
|---|---|---|
| 1. Page JSON in (any `schema_version`) | `engine.publish` | |
| 2. Host inputs checked: `links`, `assets`, `options` (http(s) URLs, asset ids) | `engine.ts` `PublishExtras` | `invalid_input` |
| 3. Migration to the current schema and block versions | `core/migrate.ts` | `invalid_document` (path `schema_version`) |
| 4. Validation: document shape, page type rules, each block's props, unique ids, style and wide-screen values | `core/validate.ts` | `invalid_document` (path and `block_id`) |
| 5. Block registry: block type to its Vue component | `blocks/registry.ts`, `blocks/index.ts` | |
| 6. Theme and layout: validated, contrast-checked `--page-*` variables; heading levels; priority image | `blocks/theme.ts`, `blocks/context.ts` | |
| 7. HTML: Vue server rendering (no client runtime), then the head (metadata), stylesheet link and the optional page script | `renderer/html.ts` | `missing_link` (path = link key) with `require_links` |
| 8. Published files: a new immutable render directory, then an atomic switch of the live link | `renderer/files.ts` | |

Vue is used only on the server, as a template engine: published HTML contains no Vue runtime,
no hydration markers and no `data-v-` attributes. Rendering is deterministic: the same document,
inputs and renderer build give the same bytes (tested).

**Safety.** Every text value is escaped by Vue's renderer or `escapeHtml`. Rich text is JSON
rendered through an allow-list (paragraphs, lists, bold, italic, links), never HTML. Every `href`
and `src` is an absolute http(s) URL (`isHttpUrl`), or `tel:`/`mailto:` built from validated
phone numbers and emails. Theme values are re-checked before they become CSS. A document can't
carry CSS, scripts or markup.

## What is versioned

| Thing | Version | Where | Changes when |
|---|---|---|---|
| Document format | `schema_version` (now 1) | `core/document.ts` | A breaking change to the document shape; add a step to `DOCUMENT_MIGRATIONS` |
| Each block | `block.version` | `core/blocks/definitions.ts` | A breaking change to a block's props; add `migrations[<old version>]` |
| Page type | `page_type.version` | `core/definitions/page-types/*.json` | Allowed or required blocks change |
| Template | `template.version` | `core/definitions/templates/*.json` | A template's starting content changes |
| Catalog | content hash | `getCatalog().version` | Anything above changes; hosts can cache by it |
| Renderer | `build` | engine config (`PAGES_RENDER_BUILD`, the image version) | Any release |
| Stylesheet | content hash | `assets/pages.<hash>.css` | pages.css or fonts change |

Published HTML records the renderer build and schema version
(`<meta name="generator" content="ToloLink Pages <build>; schema <n>">`) and links the exact
stylesheet it was rendered with.

## Template defaults, page content, published snapshot

1. **Template defaults** live in this repository. `createFromTemplate()` copies a template into a
   new document with fresh ids and records `template: {id, version}` only for reference.
2. **Page content** is that document after the user edits it, stored by the host. It never
   follows its template again: editing or versioning a template changes new pages only.
3. **Published snapshot** is the render directory `pages/<page_id>/<version>-<build>/` plus the
   stylesheet it links. It never changes after it is written; a republish writes a new
   directory and switches the live link. The last three renders are kept for rollback.

## When Pages changes

- **A new block or page type** needs nothing from existing pages.
- **A breaking block or document change** ships with its migration. Hosts call `migrate()` on
  stored documents before editing or publishing (publish does it too), so old documents keep
  working. A document from a newer engine is refused, never guessed at.
- **A renderer or stylesheet release** changes nothing on live pages. Each keeps its HTML and
  stylesheet until the host republishes it, which picks up the new HTML and stylesheet
  together. Republish everything after a release when the change matters (security fixes,
  metadata). Pages keep the HTML of the release that rendered them; the host republishes from
  its stored documents when it wants the new rendering.
- **Unknown block types** (for example a document from a newer editor) fail validation, so a
  publish never silently drops content. If such a document is rendered anyway, published pages
  skip the block and the editor preview shows a placeholder.
- **Retiring a block** is a block migration: its last version's migration turns it into a
  supported block (for example an old link style into `link_list`), so stored documents never
  hold a type the renderer no longer knows.
