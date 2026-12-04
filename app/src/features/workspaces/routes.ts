import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. */
export const workspaceRoutes: RouteRecordRaw[] = [
  {
    path: 'workspaces/new',
    name: 'workspace-new',
    component: () => import('./pages/CreateWorkspacePage.vue'),
    meta: { requiresWorkspace: false, title: 'Create workspace' },
  },
];
