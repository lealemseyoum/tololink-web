import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const analyticsRoutes: RouteRecordRaw[] = [
  {
    path: 'analytics',
    name: 'analytics',
    component: () => import('./pages/AnalyticsPage.vue'),
    meta: { title: 'Analytics' },
  },
];
