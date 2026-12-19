import type { Pinia } from 'pinia';
import { createRouter, createWebHistory } from 'vue-router';

import { queryClient } from '@/api/queryClient';
import { meQuery } from '@/features/auth/queries';
import { myWorkspacesQuery } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';

import { resolveNavigation } from './guard';
import { reloadWhenStale } from './stale';
import routes from './routes';

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean;
    guestOnly?: boolean;
    requiresWorkspace?: boolean;
    title?: string;
  }
}

/** History mode: app.tololink.com serves index.html for unknown paths. */
export function createAppRouter(store: Pinia) {
  const router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createWebHistory(),
  });

  router.beforeEach((to) => {
    const workspaces = useWorkspaceStore(store);
    return resolveNavigation(to, {
      getMe: () => queryClient.ensureQueryData(meQuery),
      getWorkspaces: () => queryClient.ensureQueryData(myWorkspacesQuery),
      reconcileWorkspace: (ids) => workspaces.reconcile(ids),
    });
  });

  router.onError((err, to) => reloadWhenStale(err, to.fullPath));

  router.afterEach((to) => {
    document.title = to.meta.title ? `${to.meta.title} · ToloLink` : 'ToloLink';
  });

  return router;
}
