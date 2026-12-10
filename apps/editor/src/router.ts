import { createRouter, createWebHistory } from "vue-router";

/**
 * Every step is a route of one app, so moving between them never reloads the page:
 * pages list, template picker, the "name your page" step, then the editor, whose tabs
 * (build, design, settings) are routes too and can be linked to directly.
 */
export const EDITOR_TABS = ["build", "design", "settings"] as const;
export type EditorTab = (typeof EDITOR_TABS)[number];

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", name: "pages", component: () => import("./views/PagesView.vue") },
    { path: "/create", name: "templates", component: () => import("./views/TemplatesView.vue") },
    { path: "/create/setup", name: "setup", component: () => import("./views/SetupView.vue") },
    { path: "/pages/:pageId", redirect: (to) => ({ name: "edit", params: { pageId: to.params["pageId"], tab: "build" } }) },
    { path: `/pages/:pageId/:tab(${EDITOR_TABS.join("|")})`, name: "edit", component: () => import("./views/EditView.vue"), props: true },
    // Links from before the tabs were routes.
    { path: "/edit/:pageId", redirect: (to) => ({ name: "edit", params: { pageId: to.params["pageId"], tab: "build" } }) },
    { path: "/:rest(.*)*", redirect: { name: "pages" } },
  ],
});
