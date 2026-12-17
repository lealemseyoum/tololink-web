# Editor

The editor is a Vue 3 + shadcn-vue plugin (`packages/editor-plugin`) whose screens are routes of
the host app's router, so moving from the pages list to a template, to naming the page, to the
editor never reloads the page. ToloLink's dashboard (`../app`) mounts it under `/pages`; there
is no standalone app. How it is mounted: [embedding.md](embedding.md). Its structure borrows what works in Bitly Pages' builder
(walkthrough with screenshots: https://claude.ai/artifact/MKa1avrVhe9eMrLStqNsX8).

## Routes

Paths as the dashboard mounts them (under its own parent route; the
route names are `pages-list`, `pages-templates`, `pages-setup` and `pages-edit`):

| Route | Screen |
| --- | --- |
| `/pages` | Pages: one card per page with a live thumbnail, address, page type, last edit and publish state (Draft, Published, Unpublished changes); search; the plan's usage; a menu to copy the link, rename (name and address), unpublish and delete |
| `/pages/new?type=<page_type>` | Choose a template: picker with live previews, filtered by page type, plus "Start from scratch" (a blank page of a type) |
| `/pages/new/setup?template=<id>` or `?blank=<page_type>` | Name your page and pick its address (suggested from the name, checked with the host), with the template previewed beside the form. The page is created only here |
| `/pages/<id>/build` | Build tab: the blocks |
| `/pages/<id>/design` | Design tab: how the whole page looks |
| `/pages/<id>/settings` | Settings tab: search and sharing (title, description, sharing image) |

`/pages/<id>` redirects to the Build tab. Switching tabs keeps the
editor mounted (and its undo history).

## Editor layout

- **Top bar**: back to Pages, the page name and its publish state, save status, undo/redo,
  "N to fix", and Publish (Publish changes once published; Published when nothing changed).
- **Left column**: the tabs. On narrow screens it is the whole screen.
- **Right column**: a sticky "Draft preview" in a phone frame, with phone, tablet and desktop
  widths. The page always renders at the chosen width and is scaled down to fit the column (the
  caption says by how much), so the blocks column keeps 380 to 600 px. Clicking a block in the
  preview opens it in the Build tab. On screens narrower than
  1024 px the preview opens from a Preview button instead.

### Build

A card per block, in page order. Collapsed, a card shows the block type, what it says, its
badges (Sample content, Hidden, Needs a fix) and a Shown/Hidden switch. **Edit** opens its fields
inside the card (one card open at a time), with Done to close it. The ⋯ menu moves, duplicates
or deletes it (blocks the page type requires can only be hidden). Drag the handle, or press
Alt+↑/Alt+↓ with a card open, to reorder.

**Add** opens "Add to your page": the blocks the page type allows, grouped by category, each
with a one-line description. The new block goes after the open one and opens.

**Sample content**: pages created from a template or from scratch mark every block
`sample: true` (an optional field of the block in the document). The first edit of a block
clears it. Renderers ignore it.

**Sample pictures**: templates show photos and illustrations, drawn by
`packages/editor-plugin/scripts/sample-images.py` (original artwork, WebP, embedded in a chunk
that loads only when a template with pictures is shown). A template names them with ids that
start with `tpl_` (`SAMPLE_ASSET_PREFIX` in core); previews render them as `data:` images,
which the renderer accepts in preview mode only. Pictures can only be stored once the page
exists, so the setup step creates the page without them, uploads each one through
`EditorHost.upload` (built from the bytes: the dashboard's CSP blocks `fetch()` of a data URL),
and saves the document once with the real asset ids. A failed upload, or a host without
uploads, leaves the page without that picture, never without the page. After editing a
template's pictures, run the script and commit the images and `images.generated.ts`.

### Design

Page-wide only; blocks never carry these settings: colour presets, colours, font, button style
and corners, page width and spacing between blocks. Choices are picture tiles rather than
drop-downs.

## Publish state

`EditorSession.published_document` (optional) is the document as last published, or `null` if
it never was. The editor compares it with the draft (key order ignored) to show Draft, Published
or Unpublished changes. A host that doesn't track it leaves it out and the editor shows no state.
The browser-storage host keeps a copy of the published document next to the draft.

## What we left out from Bitly

- Short link and QR code at the create step, analytics (Track tab): the host's. The plugin
  shows the plan's usage and limit from `PagesHost.getContext()`, and an Analytics menu item
  when the host gives `analyticsRoute`.
- Per-block schedules: a static page can't hide a block at a time without republishing or
  JavaScript. Possible later as a publish-time filter plus scheduled republish.
