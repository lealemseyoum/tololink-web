import type { RouteRecordRaw } from 'vue-router';

import { analyticsRoutes } from '@/features/analytics/routes';
import { authRoutes } from '@/features/auth/routes';
import { campaignRoutes } from '@/features/campaigns/routes';
import { linkRoutes } from '@/features/links/routes';
import { pageAnalyticsRoutes, pagesFullScreen, pagesInLayout } from '@/features/pages/routes';
import { qrRoutes } from '@/features/qr/routes';
import { settingsRoutes } from '@/features/settings/routes';
import { workspaceRoutes } from '@/features/workspaces/routes';

const routes: RouteRecordRaw[] = [
  // Each sign-in page is its own record so that `/` stays the dashboard's.
  ...authRoutes.map(({ path, ...page }): RouteRecordRaw => ({
    path,
    component: () => import('@/layouts/AuthLayout.vue'),
    children: [{ ...page, path: '' }],
  })),
  {
    path: '/',
    component: () => import('@/layouts/DashboardLayout.vue'),
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/features/home/HomePage.vue'),
        meta: { title: 'Home' },
      },
      ...linkRoutes,
      ...qrRoutes,
      ...pagesInLayout,
      ...pageAnalyticsRoutes,
      ...campaignRoutes,
      ...analyticsRoutes,
      ...settingsRoutes,
      ...workspaceRoutes,
    ],
  },
  // The Pages editor: full screen, with its own top bar (still behind sign-in and a workspace).
  { path: '/', children: pagesFullScreen },
  {
    path: '/:catchAll(.*)*',
    component: () => import('@/pages/ErrorNotFound.vue'),
    meta: { public: true },
  },
];

export default routes;
