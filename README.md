# tololink-web

Frontends of ToloLink.

| Folder   | What                                                                                                               | Served at         |
| -------- | ------------------------------------------------------------------------------------------------------------------ | ----------------- |
| `app/`   | The dashboard (links, QR codes, analytics)                                                                         | app.tololink.com  |
| `site/`  | Homepage: hero link/QR form, product, pricing, FAQ                                                                 | tololink.com      |
| `pages/` | Library used by `app/`: Pages block editor (bundled into the dashboard at `/pages`), blocks, page format, renderer | (part of the app) |

`site/` is plain HTML, CSS and one small script (`site.js`) with no build step. Its hero form sends the
URL to the dashboard (`app.tololink.com/?url=...&type=link|qr`), which opens Home with it filled in
after sign-in. It needs the tololink.com nginx CSP to allow `script-src 'self'` and
`form-action https://app.tololink.com` (tololink `deploy/nginx/sites/tololink.com.conf`).

`pages/` was the tololink-pages repository (history kept: the old commits are under the merge
commit's second parent, at their old paths). It is a pnpm workspace (Node 22): the dashboard links
its editor plugin (`app/package.json`: `file:../pages/packages/editor-plugin`) and bundles it, so
the editor ships inside the dashboard. Build the plugin before installing the app:
`cd pages && pnpm install && pnpm --filter @tololink-pages/editor-plugin build`. There is no
standalone editor app. Pages' one server-side piece, the renderer that publishes pages, is its own small image (below). See [pages/README.md](pages/README.md).

The backend is [tololink](https://github.com/lealemseyoum/tololink) (FastAPI). The dashboard is
served from the same origin as its API (`/api/v1`), so it signs in with authkit's session cookie.

## Requirements

Node.js 26 LTS (`.nvmrc`): `nvm use`.

## Dashboard

```bash
cd app
npm ci
npm run dev          # http://localhost:9000, proxies /api to TOLOLINK_API_URL (default http://localhost:8000)
```

Run the backend for local development with `AUTH_BASE_URL=http://localhost:9000` and
`AUTH_COOKIE_SECURE=false`, so its CSRF origin check and session cookie match the dev server.

See [app/README.md](app/README.md) for the stack, layout and checks.

## License

Proprietary. See [LICENSE](LICENSE).

## Releasing and deploying the dashboard

Set the version in `app/package.json` and in every Pages `package.json` (`pages/package.json`,
`pages/packages/*/`, `pages/apps/*/`; the release checks they match), commit on `main`, then tag
and push:

```bash
git tag -a v0.1.0 -m "tololink-web 0.1.0" && git push origin main v0.1.0
```

`.github/workflows/release.yml` runs the whole CI, builds `app/dist/spa` and pushes it to
`ghcr.io/lealemseyoum/tololink-web:<version>` as a files-only image (`deploy/Dockerfile`;
nothing runs it), and pushes Pages' renderer as `ghcr.io/lealemseyoum/tololink-web-renderer:<version>`.
Deploy both from the tololink repository with `deploy/prod/deploy.sh --web <version>`: host
nginx serves the dashboard files on
app.tololink.com and proxies `/api/` to the backend on the same origin
(tololink `docs/deployment/production.md`).

## Deploying the homepage

`site/` has no build and no image. Copy it to the VPS over WireGuard:

```bash
deploy/site.sh
```

It puts the files in `/var/www/tololink-site` (one sudo prompt), where host nginx serves
them on tololink.com; no reload needed. The nginx site and certificate are set up once
(tololink `docs/deployment/production.md`, "The homepage").
