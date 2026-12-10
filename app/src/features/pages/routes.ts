import type { RouteRecordRaw } from 'vue-router';

/**
 * Children of the dashboard layout. The editor plugin (tololink-pages) will add its own
 * routes here: the template picker under `pages/new` and the full-screen editor under
 * `pages/:id`. Until it ships, both names lead to the pages list.
 */
export const pagesRoutes: RouteRecordRaw[] = [
  {
    path: 'pages',
    name: 'pages',
    component: () => import('./pages/PagesPage.vue'),
    meta: { title: 'Pages' },
  },
  {
    path: 'pages/new',
    name: 'pages-create',
    redirect: { name: 'pages' },
  },
];
