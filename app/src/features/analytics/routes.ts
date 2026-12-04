import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const analyticsRoutes: RouteRecordRaw[] = [
  {
    path: 'analytics',
    name: 'analytics',
    component: () => import('@/shared/components/ComingSoon.vue'),
    props: { title: 'Analytics' },
    meta: { title: 'Analytics' },
  },
];
