# Styling

Two parts of this repository have styles, and they never share them:

| | Published pages and the editor preview | Editor interface |
|---|---|---|
| Where | `packages/blocks/src/styles/pages.css` | `apps/editor` |
| How | One hand-written CSS file, no framework, no build step | [Quasar](https://quasar.dev/) (Vue 3 components, Material icons) |
| Reaches a published page | Yes, inlined into every page | No |

The editor is built with Quasar (`quasar`, `@quasar/extras`, `@quasar/vite-plugin`; set up in
`apps/editor/src/main.ts` and `vite.config.ts`). Use Quasar components for editor screens,
panels and forms. Page styles stay framework-free so published pages are small and have no
dependencies. The editor preview renders the page inside a shadow root
(`apps/editor/src/components/PagePreview.vue`), so Quasar styles can't leak into a page and
page styles can't leak into the editor.

## pages.css

The file's header comment is the reference: the variable list, the breakpoint table, the
naming rules and the checklist for a new block. In short:

- **Delivery.** The renderer (`apps/renderer/src/html.ts`) strips comments and inlines the
  file in a `<style>` element on every published page (the CSP allows inline styles, not
  external ones). The editor injects the same file into the preview. Comment freely: comments
  don't reach published pages.
- **Theme variables.** `themeVars()` in `packages/blocks/src/theme.ts` turns the document's
  theme and layout into `--tp-*` custom properties on `.tp-page`, after validating every
  value. Styles use only these for colour, radius, font, block spacing and column width.
  Tints mix theme colours (`color-mix(in srgb, var(--tp-text) 6%, transparent)`) so they work
  on light and dark themes.

  | Variable | From | Used for |
  |---|---|---|
  | `--tp-primary` | `theme.primary` | Buttons, links, accents |
  | `--tp-on-primary` | Computed | Text on primary (black or white, by contrast) |
  | `--tp-bg` | `theme.background` | Page background |
  | `--tp-text` | `theme.text` | Text, and the base for subtle tints and borders |
  | `--tp-radius` | `theme.radius` | Corners |
  | `--tp-font` | `theme.font` | Font stack |
  | `--tp-gap` | `layout.spacing` | Space between blocks |
  | `--tp-width` | `layout.width` | Maximum width of the page column |

- **Mobile first.** Base rules are for a 360 px phone. Wider layouts are added with
  `min-width` queries only.
- **Media queries for the frame, container queries for blocks.** `@media` only changes the
  page padding. Everything inside a block uses `@container`, measured on `.tp-page__column`.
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
  and only applies inside `@container (min-width: 640px)`. Page-level classes on `.tp-page`:
  `.tp-page--<width>`, `.tp-page--light|dark` and `.tp-btn--<button style>`.

## Page structure

`PageView.vue` renders `div.tp-page` (theme variables) > `main.tp-page__column` (the query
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

Card titles are `h3` after a section heading, `h2` otherwise (`headingLevels()` in
`packages/blocks/src/context.ts`). Alignment settings are classes (`.tp-align--*`), never
`style` attributes: the theme variables on `.tp-page` are the only inline style on a page.

## Styling a new block

1. Make the root element of the block's `Render.vue` the semantic element it stands for (one
   root, so `.tp-block` and `data-block` fall through to it), with the class `.tp-<block>`, and
   its parts `.tp-<block>__<part>`. Take heading levels from `headingLevel()`.
2. Add a section to `pages.css` with the same header style as the others.
3. Write the phone layout first, with `--tp-*` variables for colour, radius, font and gaps.
4. Reuse `.tp-button` for actions and `.tp-grid` for card grids.
5. Put wider layouts in `@container (min-width: 640px)` (480 or 768 for grid columns), keyed on
   `.tp-<block>--wide-<value>` when the user chooses them. Don't use `@media` in a block.
6. Keep touch targets at least 44 px (48 px for main buttons), and add the block's links to
   the `:focus-visible` rule.
7. Run `pnpm test` (breakpoint check) and `pnpm build && pnpm e2e` (layouts at 375, 768 and
   1280 px).
