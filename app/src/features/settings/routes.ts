import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const settingsRoutes: RouteRecordRaw[] = [
  {
    path: 'settings',
    name: 'settings',
    component: () => import('@/shared/components/ComingSoon.vue'),
    props: { title: 'Settings' },
    meta: { title: 'Settings' },
  },
  {
    path: 'settings/account',
    name: 'settings-account',
    component: () => import('@/shared/components/ComingSoon.vue'),
    props: { title: 'Account settings' },
    meta: { title: 'Account settings', requiresWorkspace: false },
  },
];
