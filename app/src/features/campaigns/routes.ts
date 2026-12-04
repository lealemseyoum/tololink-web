import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const campaignRoutes: RouteRecordRaw[] = [
  {
    path: 'campaigns',
    name: 'campaigns',
    component: () => import('@/shared/components/ComingSoon.vue'),
    props: { title: 'Campaigns' },
    meta: { title: 'Campaigns' },
  },
];
