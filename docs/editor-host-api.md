# Editor host API

The editor is a standalone web app with no backend or sign-in. Everything it needs from a host
goes through the `EditorHost` interface (`apps/editor/src/host.ts`). The adapter shipped with
the editor (`apps/editor/src/hosts/http.ts`) implements it over this small HTTP API, which the
host app provides. Another adapter can replace it without touching the editor.

## Opening the editor

The host sends the person to

    https://<editor>/#api=<base url>&page=<page id>&token=<token>

- The values sit in the fragment, so they never reach the editor's web server or its logs. The
  editor removes them from the address bar on load.
- `api` must be https (localhost is allowed for development).
- `token` is short-lived and scoped to one page. The host decides what it allows (for example,
  edit but not publish) and how long it lives. The editor never stores it.
- Without these values the editor runs against a local demo host (localStorage).

The host API must allow the editor's origin with CORS (`Authorization` and `Content-Type`
headers; GET, PUT and POST).

## Endpoints

Every request sends `Authorization: Bearer <token>`. Errors are any non-2xx status with an
optional JSON body `{ "message": "..." }`, which the editor shows as is.

| Call | Request | Response |
| --- | --- | --- |
| `GET {api}/pages/{page}/editor-session` | | `{ document, assets, page_url, branding }` |
| `PUT {api}/pages/{page}/draft` | `{ document }` | any 2xx |
| `POST {api}/pages/{page}/publish` | `{ document }` | `{ url }` |
| `POST {api}/pages/{page}/assets` | multipart, field `file` (JPEG, PNG or WebP) | `{ asset_id, url }` |

- `document` is a page document. The editor migrates whatever version it gets and only
  publishes documents that pass `validate()`. The host should still validate on its side with
  the engine before it stores or publishes.
- `assets` maps asset ids to public image URLs; `page_url` is null before the first publish;
  `branding` shows the "Made with ToloLink" footer.
- On publish the host runs the engine's own flow: validate, `extractLinks`, its own link and
  quota rules, then `publish` to the renderer.
