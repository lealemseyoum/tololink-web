# CSS and asset delivery

Published pages link one shared stylesheet and load self-hosted fonts. Both are
content-hashed, cached for a year, and never deleted.

## Files

```
<root>/assets/pages.<hash>.css               @font-face rules + pages.css, minified
<root>/assets/fonts/<name>.<hash>.woff2      Noto Sans / Serif, Latin and Ethiopic
<root>/pages/<page_id>/<version>-<build>/    index.html (+ contact.vcf)
```

`installAssets()` (`apps/renderer/src/assets.ts`) writes them the first time a renderer build
publishes. The hash is the first 10 hex characters of the file's SHA-256, so the name changes
exactly when the content changes. Font URLs inside the stylesheet are relative
(`fonts/<name>.<hash>.woff2`), so the stylesheet works at any `assets_url`.

## What a page contains

```html
<link rel="preload" href=".../_assets/fonts/noto-sans-latin-wght-normal.<hash>.woff2" as="font" ...>
<link rel="stylesheet" href=".../_assets/pages.<hash>.css">
```

Plus the theme's `--page-*` values in the `style` attribute of `.pages-root`. No other CSS.
A browser downloads only the fonts a page uses (`unicode-range` and the page's font).

| | Before | Now |
|---|---|---|
| Link-in-bio fixture HTML | 13.2 KB (3.8 KB gzipped) | 3.7 KB (1.5 KB gzipped) |
| Stylesheet | inlined in every page | 12.0 KB (2.8 KB gzipped), downloaded once for all pages |

## Caching (deploy/nginx/pages-site.conf)

| Path | Cache-Control | Why |
|---|---|---|
| `/p/<slug>` (HTML) | `public, max-age=60` | A republish shows within a minute |
| `/p/<slug>/contact.vcf` | `public, max-age=60` | Same as the page |
| `/p/_assets/*` (CSS, fonts) | `public, max-age=31536000, immutable` | Names change with content |

Compression: Caddy in front compresses with zstd and gzip; nginx also gzips HTML, CSS and
vCards for deployments without Caddy. woff2 is already compressed.

CSP: `style-src 'self' 'unsafe-inline'`. `'self'` allows the shared stylesheet;
`'unsafe-inline'` is needed for the theme's `style` attribute and standalone pages. If a site's
`assets_url` is on another origin, add that origin to `style-src` and `font-src`.

## Updates and backward compatibility

- **A stylesheet change** (pages.css or fonts) produces a new `pages.<hash>.css` the next time
  the renderer publishes. Older files stay, so every live page keeps the exact stylesheet it
  was rendered with. Nothing changes on a live page until it is republished.
- **A renderer change** (block HTML, page shell) changes the render build. Pages show the new
  output only when the host republishes them (README: "Republish after a renderer change").
  HTML and stylesheet move together, so a page never gets HTML that its CSS doesn't know.
- **Cache invalidation** is never needed for assets: a new file has a new name. HTML expires
  after 60 s; with a CDN in front, purge `/p/<slug>` on publish.
- **Cleanup**: old stylesheets are about 12 KB each and fonts change only with a dependency
  update, so nothing deletes them. To reclaim space, delete files no live render references
  (`grep -rho 'pages\.[0-9a-f]*\.css' <root>/pages`).

## Standalone pages

`publish` with `options.standalone: true` inlines the CSS (and the page's `@font-face` rules)
instead of linking the stylesheet, so `index.html` also works as a single file, for exports or
email attachments. Fonts still load from `assets_url`; without them the page falls back to
system fonts.
