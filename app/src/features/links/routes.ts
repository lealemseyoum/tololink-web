import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const linkRoutes: RouteRecordRaw[] = [
  {
    path: 'links',
    name: 'links',
    component: () => import('./pages/LinksPage.vue'),
    meta: { title: 'Links' },
  },
];
