import type { RouteRecordRaw } from "vue-router";
import { routeNames } from "./config";

/**
 * The Pages screens as routes the host mounts in its own router. Paths are relative (no leading
 * slash), so they work as children of any parent route:
 *
 *   const { inLayout, fullScreen } = pagesRoutes();
 *   { path: "/", component: DashboardLayout, children: [...otherRoutes, ...inLayout] },
 *   { path: "/", component: FullScreenLayout, children: fullScreen },
 *
 * - inLayout: the pages list (`pages`), the template picker (`pages/new?type=`) and the
 *   "name your page" step (`pages/new/setup`), meant to render inside the host's layout.
 * - fullScreen: the editor (`pages/:pageId/build|design|settings`), which brings its own top bar
 *   with a back arrow, like a document editor.
 *
 * Names are `<prefix>list`, `<prefix>templates`, `<prefix>setup` and `<prefix>edit` (prefix
 * "pages-" by default), so they can't clash with the host's. Pass the same prefix to the plugin.
 */
export const EDITOR_TABS = ["build", "design", "settings"] as const;
export type EditorTab = (typeof EDITOR_TABS)[number];

export interface PagesRoutesOptions {
  /** Path of the pages list, relative to the parent route. Default "pages". */
  basePath?: string;
  /** Prefix of every route name. Default "pages-"; give the plugin the same one. */
  routeNamePrefix?: string;
}

export interface PagesRoutes {
  inLayout: RouteRecordRaw[];
  fullScreen: RouteRecordRaw[];
}

export function pagesRoutes(options: PagesRoutesOptions = {}): PagesRoutes {
  const base = (options.basePath ?? "pages").replace(/^\/+|\/+$/g, "");
  const names = routeNames(options.routeNamePrefix);
  return {
    inLayout: [
      { path: base, name: names.list, component: () => import("./views/PagesView.vue"), meta: { title: "Pages" } },
      { path: `${base}/new`, name: names.templates, component: () => import("./views/TemplatesView.vue"), meta: { title: "Create a page" } },
      { path: `${base}/new/setup`, name: names.setup, component: () => import("./views/SetupView.vue"), meta: { title: "Name your page" } },
    ],
    fullScreen: [
      { path: `${base}/:pageId`, redirect: (to) => ({ name: names.edit, params: { pageId: String(to.params["pageId"]), tab: "build" } }) },
      {
        path: `${base}/:pageId/:tab(${EDITOR_TABS.join("|")})`,
        name: names.edit,
        component: () => import("./views/EditView.vue"),
        props: true,
        meta: { title: "Edit page" },
      },
    ],
  };
}
