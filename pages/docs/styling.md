# Styling

Two parts of this repository have styles, and they never share them:

| | Published pages and the editor preview | Editor interface |
|---|---|---|
| Where | `packages/blocks/src/styles/pages.css` | `packages/editor-plugin` (scoped under `.tlp-root`) |
| How | One hand-written CSS file, no framework, no build step | [shadcn-vue](https://www.shadcn-vue.com/) (reka-ui components, Tailwind, lucide icons) |
| Reaches a published page | Yes, as one shared, cached stylesheet | No |

The editor is built with shadcn-vue (`reka-ui`, Tailwind utility classes, `@lucide/vue`). The host app
owns the theme (the dashboard does it in `app/src/css/app.css`) and generates the plugin's Tailwind classes;
the plugin's own CSS (`packages/editor-plugin/src/styles/editor.css`) is scoped under
`.tlp-root` and takes its colours from the host ([embedding.md](embedding.md#styles-and-theme)). Use the shadcn-vue components in `src/ui` for editor screens,
panels and forms. Page styles stay framework-free so published pages are small and have no
dependencies. The editor preview renders the page inside a shadow root
(`packages/editor-plugin/src/components/PagePreview.vue`), so the editor's styles can't leak into a page and
page styles can't leak into the editor.

## pages.css

The file's header comment is the reference: the variable list, the breakpoint table, the
naming rules and the checklist for a new block. In short:

- **Delivery.** The renderer strips comments, minifies the file and publishes it once as a
  shared, content-hashed `pages.<hash>.css` that every page links; standalone exports inline
  it instead ([delivery.md](delivery.md)). The editor injects the same file into the preview.
  Comment freely: comments don't reach published pages.
- **Scope.** Every selector starts with `.pages-root` (the published `<body>` uses
  `.pages-body`), so page styles can't reach another application and don't rely on one.
  A test fails on any unscoped selector, `!important` or id selector.
- **Sections.** 1 Reset and base, 2 Design tokens, 3 Page container and layout,
  4 Typography, 5 Shared components, 6 Blocks, 7 Responsive rules, 8 Accessibility and
  interaction states. New rules go in the section they belong to.
- **Theme variables.** `themeVars()` in `packages/blocks/src/theme.ts` turns the document's
  theme and layout into `--page-*` custom properties on `.pages-root` (the only inline style
  on a page). Every value is validated, and colours are adjusted to pass WCAG AA (4.5:1)
  against the background: text falls back to black or white, links and accent text fall back
  to the text colour, muted text to the text colour.

  | Tier | Variable | Set from |
  |---|---|---|
  | Global | `--page-primary` | `theme.primary` |
  | Global | `--page-on-primary` | Black or white, whichever reads on primary |
  | Global | `--page-background` | `theme.background`; the middle colour of a gradient backdrop |
  | Global | `--page-backdrop` | Only with `theme.backdrop`: a `linear-gradient()`, a built-in pattern, or a picture under a cover of the background colour. Patterns that tile also set `--page-backdrop-size` and `--page-backdrop-repeat`. pages.css draws it over the flat colour |
  | Global | `--page-text` | `theme.text` (AA on background) |
  | Global | `--page-muted` | Text mixed 75% into background (AA), for secondary text |
  | Global | `--page-link-color` | Primary if AA on background, else text |
  | Global | `--page-border-radius` | `theme.radius`: 0, 6, 12 or 999px |
  | Global | `--page-font-family` | `theme.font` |
  | Global | `--page-shadow` | pages.css |
  | Layout | `--page-content-width` | `layout.width`: 480, 768 or 1120px |
  | Layout | `--page-block-spacing` | `layout.spacing`: 0.75, 1 or 1.5rem |
  | Layout | `--page-section-spacing`, `--page-container-padding`, `--page-container-padding-block` | pages.css (padding grows from 768px) |
  | Component | `--page-button-background`, `--page-button-text`, `--page-button-border`, `--page-button-radius` | pages.css, from the global ones and the button style |
  | Component | `--page-telegram`, `--page-on-telegram`, `--page-whatsapp`, `--page-on-whatsapp` | pages.css, fixed brand colours (not from the theme) for the Telegram and WhatsApp buttons; each pair is AA (4.5:1) |
  | Component | `--page-card-background`, `--page-card-border`, `--page-tint` | pages.css, theme colours mixed |

  **Backdrop.** `theme.backdrop` is optional (absent: the flat colour, as every page made before it)
  and was added without a new `schema_version`, so a rollback still opens every page. It is a gradient
  (two colours and an angle), a pattern (an id from `BACKDROP_PATTERNS`, drawn in the primary colour) or a picture (`image_asset_id`, whose key ends in `asset_id` so the host
  publishes the file, and an `overlay` of 30 to 95%). The document never carries CSS: `themeVars()`
  builds it, takes the picture URL only from the host's asset map (http or https, quotes and
  brackets escaped, the largest resized copy up to 1600 px) and checks text contrast against every
  colour of a gradient. A gradient too wide for any text colour is reported by `textContrast()`
  and the editor says so; a picture is judged by its cover colour, so the editor suggests raising the cover.
  Patterns are a fixed list of ids that `PATTERNS` in theme.ts maps to CSS: no files, and a document can't name anything else.

  Section 2 of pages.css gives every variable a default, so the stylesheet works on its own.
  Predefined themes are `THEME_PRESETS` in `packages/core/src/tokens.ts`; a page stores the
  resulting colours, so editing a preset never changes existing pages. Responsive behaviour
  doesn't depend on the theme.
- **Mobile first.** Base rules are for a 360 px phone. Wider layouts are added with
  `min-width` queries only.
- **Media queries for the frame, container queries for blocks.** `@media` only changes the
  page padding. Everything inside a block uses `@container`, measured on `.pages-root__main`.
  That keeps the editor preview and the published page identical, and keeps a narrow
  link-in-bio column in its phone layout on a desktop screen.
- **Breakpoints are tokens.** Query widths come from `packages/core/src/tokens.ts`:
  `WIDE_CONTAINER` (640, where a block's "wider screens" settings apply) and `BREAKPOINTS`
  (sm 480 and md 768 are used for grid columns and page padding). CSS can't use variables in
  queries, so the numbers are repeated in the stylesheet, and
  `packages/blocks/test/blocks.test.ts` fails if a query uses any other number. Change a
  breakpoint in `tokens.ts` and in the stylesheet together.
- **Names.** BEM with a `tp-` prefix: `.tp-<block>`, `.tp-<block>__<part>`,
  `.tp-<block>--<variant>`. A "wider screens" setting renders as `.tp-<block>--wide-<value>`
  and only applies inside `@container (min-width: 640px)`. Page-level classes on `.pages-root`:
  `.pages-root--<width>`, `.pages-root--light|dark` and `.pages-root--btn-<button style>`.
  Shared pieces: `.tp-button` (`--secondary`; `--app` with `.tp-button__icon` for an app's
  mark, and `--telegram` / `--whatsapp` for its brand colour), `.tp-grid`, `.tp-card`
  (`--outlined`).

## Page structure

`PageView.vue` renders `div.pages-root` (theme variables) > `main.pages-root__main` (the query
container) > one element per block, then `footer.tp-branding` after `main`. There is no
wrapper per block: each block's root element is its semantic element, and gets `.tp-block`
and `data-block` (the editor preview uses them to select blocks).

| Block | Root element |
|---|---|
| Profile, hero | `header` (title is the page's `h1` when it is the first of them, else `h2`) |
| Text | `section` |
| Link list, social links | `nav` with an `aria-label` |
| Products and services, highlights | `section` > `ul.tp-grid` > `li` > `article` |
| Contact | `address` |
| Gallery | `section` > `ul.tp-grid` > `li` > `figure` |
| Location | `section` with `address` |
| Heading | `h2` or `h3` |
| Button, Telegram button, WhatsApp button | `a.tp-button` (Telegram and WhatsApp add `--app`, and `--telegram` / `--whatsapp` unless the block's colour style is `theme`) |

Card titles are `h3` after a section heading, `h2` otherwise (`headingLevels()` in
`packages/blocks/src/context.ts`). Alignment settings are classes (`.tp-align--*`), never
`style` attributes: the theme variables on `.pages-root` are the only inline style on a page.

## Styling a new block

1. Make the root element of the block's `Render.vue` the semantic element it stands for (one
   root, so `.tp-block` and `data-block` fall through to it), with the class `.tp-<block>`, and
   its parts `.tp-<block>__<part>`. Take heading levels from `headingLevel()`.
2. Add its phone layout to section 6 of `pages.css` and its wider layouts to section 7, every
   selector starting with `.pages-root`.
3. Write the phone layout first, with `--page-*` variables for colour, radius, font and gaps.
4. Reuse `.tp-button` for actions and `.tp-grid` for card grids.
5. Put wider layouts in `@container (min-width: 640px)` (480 or 768 for grid columns), keyed on
   `.tp-<block>--wide-<value>` when the user chooses them. Don't use `@media` in a block.
6. Keep touch targets at least 44 px (48 px for main buttons). Links and buttons get the
   shared focus outline (section 8) without extra rules.
7. Run `pnpm test` (breakpoint check) and `pnpm build && pnpm e2e` (layouts at 375, 768 and
   1280 px).
