import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const linkRoutes: RouteRecordRaw[] = [
  {
    path: 'links',
    name: 'links',
    component: () => import('@/shared/components/ComingSoon.vue'),
    props: { title: 'Links' },
    meta: { title: 'Links' },
  },
];
