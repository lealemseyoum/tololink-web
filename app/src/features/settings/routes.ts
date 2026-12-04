import type { RouteRecordRaw } from 'vue-router';

/** Children of the dashboard layout. Account pages work without a workspace. */
export const settingsRoutes: RouteRecordRaw[] = [
  {
    path: 'settings',
    component: () => import('./pages/SettingsLayout.vue'),
    children: [
      { path: '', name: 'settings', redirect: { name: 'settings-workspace' } },
      {
        path: 'account',
        name: 'settings-account',
        component: () => import('./pages/ProfilePage.vue'),
        meta: { title: 'Profile', requiresWorkspace: false },
      },
      {
        path: 'account/security',
        name: 'settings-security',
        component: () => import('./pages/SecurityPage.vue'),
        meta: { title: 'Password and two-step verification', requiresWorkspace: false },
      },
      {
        path: 'account/devices',
        name: 'settings-sessions',
        component: () => import('./pages/SessionsPage.vue'),
        meta: { title: 'Signed-in devices', requiresWorkspace: false },
      },
      {
        path: 'workspace',
        name: 'settings-workspace',
        component: () => import('./pages/WorkspaceGeneralPage.vue'),
        meta: { title: 'Workspace' },
      },
      {
        path: 'workspace/members',
        name: 'settings-members',
        component: () => import('./pages/MembersPage.vue'),
        meta: { title: 'Members' },
      },
      {
        path: 'workspace/api-keys',
        name: 'settings-api-keys',
        component: () => import('./pages/ApiKeysPage.vue'),
        meta: { title: 'API keys' },
      },
      {
        path: 'workspace/plan',
        name: 'settings-plan',
        component: () => import('./pages/PlanPage.vue'),
        meta: { title: 'Plan and billing' },
      },
    ],
  },
];
