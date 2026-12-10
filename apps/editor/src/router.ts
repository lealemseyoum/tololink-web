import { pagesRoutes } from "@tololink-pages/editor-plugin";
import { createRouter, createWebHistory } from "vue-router";
import StandaloneLayout from "./StandaloneLayout.vue";

/**
 * The plugin's routes mounted the way a host app mounts them: the list, template picker and
 * setup step inside the app's layout, the editor full screen. Pages live under /pages.
 */
const { inLayout, fullScreen } = pagesRoutes();

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", redirect: { name: "pages-list" } },
    { path: "/", component: StandaloneLayout, children: inLayout },
    { path: "/", children: fullScreen },
    // Addresses from before 0.2.
    { path: "/create", redirect: (to) => ({ name: "pages-templates", query: to.query }) },
    { path: "/create/setup", redirect: (to) => ({ name: "pages-setup", query: to.query }) },
    { path: "/edit/:pageId", redirect: (to) => ({ name: "pages-edit", params: { pageId: String(to.params["pageId"]), tab: "build" } }) },
    { path: "/:rest(.*)*", redirect: { name: "pages-list" } },
  ],
});
