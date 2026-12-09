import { createRouter, createWebHistory } from "vue-router";

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: "/", name: "pages", component: () => import("./views/PagesView.vue") },
    { path: "/edit/:pageId", name: "edit", component: () => import("./views/EditView.vue"), props: true },
    { path: "/:rest(.*)*", redirect: { name: "pages" } },
  ],
});
