import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const linkRoutes: RouteRecordRaw[] = [
  {
    path: 'links',
    name: 'links',
    component: () => import('./pages/LinksPage.vue'),
    meta: { title: 'Links' },
  },
  {
    path: 'links/new',
    name: 'link-create',
    component: () => import('./pages/LinkCreatePage.vue'),
    meta: { title: 'Create a link' },
  },
  {
    path: 'links/import',
    name: 'links-import',
    component: () => import('./pages/ImportLinksPage.vue'),
    meta: { title: 'Import links' },
  },
  {
    path: 'links/:id(\\d+)',
    name: 'link-details',
    component: () => import('./pages/LinkDetailsPage.vue'),
    meta: { title: 'Link details' },
  },
];
