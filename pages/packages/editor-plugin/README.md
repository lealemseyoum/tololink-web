# @tololink-pages/editor-plugin

The Pages block editor as a Vue 3 plugin: the pages list, template picker, setup step and
editor, as routes of the host app's router. The host brings Vue, Vue Router and a shadcn-vue theme (Tailwind v4, reka-ui, lucide, vue-sonner) and
implements `PagesHost`; the plugin never talks to a server itself.

```ts
import { TololinkPages, pagesRoutes } from "@tololink-pages/editor-plugin";
import "@tololink-pages/editor-plugin/style.css";
import "@tololink-pages/editor-plugin/fonts.css";

app.use(TololinkPages, { host: myPagesHost });
const { inLayout, fullScreen } = pagesRoutes(); // add to the router
```

In tololink-web the dashboard links this package from `../pages/packages/editor-plugin` (see the repository README).
The full guide (routes, the host contract, theming, the renderer API) is
[docs/embedding.md](https://github.com/lealemseyoum/tololink-pages/blob/main/docs/embedding.md).

In the repository: `pnpm --filter @tololink-pages/editor-plugin build` writes `dist/` and
checks it (`scripts/check-dist.mjs`); `pnpm --filter @tololink-pages/editor-plugin pack:release`
lays out the installable package in `release/editor-plugin/`.
