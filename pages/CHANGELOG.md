# Changelog

Pages is released with tololink-web since the move: its tag `v<version>` makes the dashboard
(editor bundled) and the renderer and web images at that version. Entries up to 0.2.0 are
tololink-pages releases.

## 0.20.2 - 2026-12-19

- A dashboard tab that was open during a deploy loads the new version at the next click. Before, the click did nothing, because the old version's files were gone.

## 0.20.1 - 2026-12-19

Found while checking 0.20.0 in production. Works with ToloLink 0.15.0.

- **Import** reads a `back_half` column (also `alias`, `slug`). Before, only a whole short link (`link`) was read and such a column was ignored without a word, so the links got random back-halves. The preview now names the columns it doesn't use and says why a line is skipped.
- **Link details** show the link's UTM values.

## 0.20.0 - 2026-12-19

Needs ToloLink 0.15.0 (ADRs 0017 to 0019); deploy both together.

- **Pages are at `goto.et/<name>`**, without `/p/`; product codes are at `gs1.et`. The renderer image's nginx config serves pages from the root of their domain, so it must only be included by the pages' own site. Old page addresses stop working.
- **Link form**: the four other UTM fields of Google Analytics (`utm_id`, `utm_source_platform`, `utm_creative_format`, `utm_marketing_tactic`), up to 10 custom parameters, and saving or deleting templates. Blocked, reserved and premium back-halves are told while typing.
- **Analytics**: the other UTM values once they were used, and custom parameters; a page's analytics show every UTM value of its address.
- **Import** reads UTM columns and `param:<name>` columns. A reserved or premium back-half is reported, never replaced by a random one.
- Features the workspace's plan doesn't have are marked "Paid plans". Which plan has what comes from the server.
- The page address field says in words why an address can't be used.

## 0.19.0 - 2026-12-19

Needs ToloLink 0.14.0 (ADR 0016).

- **Link form**: separate destinations for iPhone and Android, a switch that passes the short link's parameters on to the destination, and "Fill for SMS" for the UTM values. The link's page and Analytics → Devices show which destination visitors were sent to.
- **Import** makes links 100 at a time instead of one by one, reads `external_id`, `ios_destination` and `android_destination` columns, and the results (with the new short links) can be downloaded as CSV.
- **Product (GS1) QR codes**: a GTIN with its check digit checked while typing, batch, serial and expiry date, and the smallest size to print.

## 0.18.1 - 2026-12-19

- The dashboard has a ToloLink browser icon (a placeholder design) instead of the framework's default one.

## 0.18.0 - 2026-12-19

- **QR code for a page**: a QR button on each published page of the Pages list (and "QR code" in its menu) opens a preview with a few colours and SVG (for print) or PNG downloads. The code holds the page's address with `utm_source=qr`, so scans count as views in the page's analytics, in the new **Sources** card as "QR code". Renaming a published page now also warns that printed QR codes stop working. Needs ToloLink 0.13.0 (ADR 0015).

## 0.17.0 - 2026-12-18

- Address verification: the **/verify-email** page that the confirmation email links to (with a form to send a new link), a reminder on the sign-in page, and sign-up text that says when email isn't set up. Sign-in now needs a confirmed address (ToloLink 0.12.0; existing accounts count as confirmed).

## 0.16.0 - 2026-12-18

- Account → Security has **Your data**: download everything ToloLink and authkit hold about you (JSON), and delete your account (type the phrase; asks you to sign in again first; refused while you own a workspace). Needs ToloLink 0.11.0.

## 0.15.0 - 2026-12-18

- Paying for a plan now goes through the backend's authkit billing (ToloLink 0.10.0): the plan page subscribes, then pays the invoice on Chapa; the return page follows the payment by id kept in this tab; payment history lists invoices. Needs ToloLink 0.10.0.
- Renewing is refused for another plan or period than the running subscription (the server invoices it as bought); the plan page says so.
- Chapa's webhook address changed to `/api/v1/auth/payments/webhooks/chapa` (backend setting in Chapa's dashboard, see the ToloLink 0.10.0 notes).

## 0.14.2 - 2026-12-18

- Homepage (tololink.com): the text "paying online is coming soon" is replaced by how paying works, and **Choose Pro** now opens the plan page.
- The homepage's prices, limits and plan comparison are filled in from the plans in the database when it is deployed (`deploy/site.sh`), so they cannot drift from what the app sells. `--offline` ships the numbers already in the page.

## 0.14.1 - 2026-12-18

- Links, QR Codes, Pages and Campaigns now open the same way: a header, then (before you have created anything) a banner with a picture and cards to start from. Pages no longer sits in a narrow centered column; it fills the screen like the others.
- Campaigns has a proper first screen: a banner and six ideas (product launch, sale, event, print, social media, partners). Each opens the new-campaign form already filled in.

## 0.14.0 - 2026-12-18

- Home has a new look: a welcome header, tiles for links this month, dynamic QR codes, Pages and engagements over 7 days, shortcuts to create things, and a plan card.
- The plan card shows your plan and usage. On Free, owners and admins get an **Upgrade** button right on Home, and a hint about what the next plan gives once a limit is almost used. On a paid plan it shows when the plan ends and a **Renew** button.
- When a plan limit or a locked feature stops you (a new link, QR code, Page, team member, API key, export or QR logo), an upgrade dialog says what you reached, what the next plan gives and its price in birr. Members who can't change the plan are told to ask an owner or admin.

## 0.13.0 - 2026-12-17

- Plan screen: pay for a plan in birr. Choose monthly or yearly, press **Upgrade** (or **Renew**) and pay on Chapa's page; coming back, the dashboard checks the payment and changes the plan. Only owners and admins can pay.
- The plan shows when it ends ("Runs until ..."); after that the workspace goes back to Free, and your links, QR codes and pages keep working.
- A **Payments** list shows every attempt with its status. A failed or cancelled payment changes nothing.
- Needs the ToloLink backend 0.9.0 or newer.

## 0.12.2 - 2026-12-17

- Links and QR Codes: an empty list is now a landing page like Pages has: what the feature is for, a button to create the first one, and cards to start (create, import, add a QR code or a page; or one card per QR type). Searches and filters with no result still show the list.
- QR codes: the create form opens on a given type (`/qr-codes/new?type=wifi`).

## 0.12.1 - 2026-12-17

- Templates now come with pictures: profile photos, a cover, product photos and hero images, all original illustrations. When you create a page they are uploaded to it, so you can replace them with your own. If the upload fails the page is still created, without the pictures.
- Profiles can have a cover image (a banner above the photo). **Profile photo** and **Cover image** are now the first fields of the Profile block.
- Hero and single images keep their corners rounded at most 24px (a Pill theme made them ovals).
- Editor: pictures that load after a preview is shown now appear.

## 0.12.0 - 2026-12-17

- Pages: choose a **Background** under Design: a gradient (eight presets, or your own two colours and direction), a built-in pattern (dots, grid, stripes, rings, glow) or your own picture with a cover to keep text readable. Text colour adjusts to the background, and the editor warns when a gradient is too wide to read on.
- All eight templates have a new look, each with its own background and sample content for Ethiopia; the Event template is in Amharic. Pages already made from a template don't change.
- Editor and template previews show a sample avatar where a profile has no photo. Published pages show a photo only once you upload one.
- Pages saved with a background keep working if the dashboard is rolled back: the document format version is unchanged.

## 0.11.0 - 2026-12-17

- Pages list: the empty state now shows what a page is, with a card for each page type that opens the template picker on that type.
- Editor: publishing a page that still has a template's sample content asks first; **Review sample content** opens the first such block.
- The Digital business card page type has its own icon (it showed a question mark).

## 0.10.3 - 2026-12-16

- Pages list: **Delete page** works again (the confirm dialog cleared the page before deleting it, so nothing happened).
- Editor: on phones the floating Preview button hides while a block is open, so it no longer covers Done.

## 0.10.2 - 2026-12-16

- Editor: below 1024px the preview column is hidden again (it showed under the blocks next to the Preview button), and the Draft badge hides on phones.

## 0.10.1 - 2026-12-16

- Same as 0.10.0, which was tagged but never released: its commit carried generated build files that failed the lint check.

## 0.10.0 - 2026-12-16

- **Editor UI moved to shadcn-vue** (reka-ui, Tailwind v4, lucide, vue-sonner). The plugin's peer
  dependencies are now `vue`, `vue-router`, `reka-ui`, `@lucide/vue` and `vue-sonner`; the host needs a Tailwind v4 shadcn theme that
  scans the plugin for classes. Published pages and the renderer are unchanged (SSR HTML identical for every fixture).

## 0.9.0 - 2026-12-13

- No Pages changes; the version follows the dashboard (usage meter, QR rows, search, weekly insights).

## 0.8.0 - 2026-12-12

- No Pages changes; the version follows the dashboard (it gained Campaigns, which can hold pages).

## 0.7.0 - 2026-12-12

- No Pages changes; the version follows the dashboard (its Analytics gained a Pages tab).

## 0.6.0 - 2026-12-11

- Beacons also send `ref` (the page's `document.referrer`), so the host can show where
  visitors came from. The page script changed, so its CSP hash did: hosts re-render published
  pages after upgrading (ToloLink's release does it).
- The pages list shows a page's views when the host gives `PageSummary.views`.

## 0.5.0 - 2026-12-10

- Moved into tololink-web (`pages/`, history kept). The dashboard links and bundles the editor
  plugin; no plugin tags or `PAGES_TOKEN`. The images are built and pushed by tololink-web's
  release. This folder's own workflows and its standalone VPS deploy are gone.
- The standalone editor app (`apps/editor`), its nginx config and browser tests, and the
  plugin's packaging for other hosts are removed: the dashboard is the only editor. The only
  image is the renderer, `tololink-web-renderer`; it carries host nginx's /p/ config with the CSP
  hash filled in. The nginx image (`tololink-pages-web`) and the local compose file are gone.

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
