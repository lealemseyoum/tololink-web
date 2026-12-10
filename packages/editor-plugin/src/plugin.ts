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
 * It only provides the host to the Pages screens. It does not install Quasar or its plugins,
 * set brand colours, create a router, mount anything or style html/body: the host app does
 * those. It needs Quasar 2 with the Notify and Dialog plugins, Vue Router, and the stylesheet
 * `@tololink-pages/editor-plugin/style.css` (plus `fonts.css` for the page fonts).
 */
export const TololinkPages: Plugin<[PagesPluginOptions]> = {
  install(app, options) {
    if (!options?.host) throw new Error("TololinkPages needs a host: app.use(TololinkPages, { host }).");
    app.provide(PAGES_CONFIG, { host: options.host, names: routeNames(options.routeNamePrefix ?? DEFAULT_ROUTE_NAME_PREFIX) });
  },
};
