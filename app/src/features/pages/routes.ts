/**
 * The Pages screens, from the editor plugin: the list, template picker and setup step render
 * inside the dashboard layout; the editor is full screen with its own top bar and back arrow.
 * Route names: `pages-list`, `pages-templates`, `pages-setup`, `pages-edit`, and ToloLink's
 * `page-analytics` (a page's views and clicks, opened from the page's menu).
 */
import { pagesRoutes } from '@tololink-pages/editor-plugin';
import type { RouteRecordRaw } from 'vue-router';

export const { inLayout: pagesInLayout, fullScreen: pagesFullScreen } = pagesRoutes();

/** ToloLink's own page screen, in the dashboard layout. */
export const pageAnalyticsRoutes: RouteRecordRaw[] = [
  {
    path: 'analytics/pages/:id',
    name: 'page-analytics',
    component: () => import('./PageAnalyticsPage.vue'),
    meta: { title: 'Page analytics' },
  },
];
