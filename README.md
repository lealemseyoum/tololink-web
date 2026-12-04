# tololink-web

Frontends of ToloLink.

| Folder | What                                       | Served at        |
| ------ | ------------------------------------------ | ---------------- |
| `app/` | The dashboard (links, QR codes, analytics) | app.tololink.com |

The marketing site (tololink.com) will get its own folder later.

The backend is [tololink](https://github.com/lealemseyoum/tololink) (FastAPI). The dashboard is
served from the same origin as its API (`/api/v1`), so it signs in with authkit's session cookie.

## Requirements

Node.js 26 LTS (`.nvmrc`; Quasar needs Node 22 or later): `nvm use`.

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
