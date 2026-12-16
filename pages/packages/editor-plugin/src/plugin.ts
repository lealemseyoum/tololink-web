import type { Plugin } from "vue";
import { DEFAULT_ROUTE_NAME_PREFIX, PAGES_CONFIG, routeNames } from "./config";
import type { PagesHost } from "./contract";

export interface PagesPluginOptions {
  /** Where pages come from and go to; see contract.ts. */
  host: PagesHost;
  /** Prefix of the route names; must match pagesRoutes({ routeNamePrefix }). Default "pages-". */
  routeNamePrefix?: string;
}

/**
 * The Pages editor as a Vue plugin: `app.use(TololinkPages, { host })`, then add
 * `pagesRoutes()` to the app's router.
 *
 * It only provides the host to the Pages screens. It does not create a router, mount anything,
 * set theme colours or style html/body: the host app does those. It needs a shadcn-vue theme
 * (Tailwind v4 with the shadcn colour variables, scanning this package for classes), a vue-sonner
 * `<Toaster />`, Vue Router, and the stylesheet `@tololink-pages/editor-plugin/style.css`
 * (plus `fonts.css` for the page fonts).
 */
export const TololinkPages: Plugin<[PagesPluginOptions]> = {
  install(app, options) {
    if (!options?.host) throw new Error("TololinkPages needs a host: app.use(TololinkPages, { host }).");
    app.provide(PAGES_CONFIG, { host: options.host, names: routeNames(options.routeNamePrefix ?? DEFAULT_ROUTE_NAME_PREFIX) });
  },
};
