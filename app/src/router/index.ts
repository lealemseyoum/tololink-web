import { defineRouter } from '#q-app';
import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router';

import { queryClient } from '@/api/queryClient';
import { meQuery } from '@/features/auth/queries';
import { myWorkspacesQuery } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';

import { resolveNavigation } from './guard';
import routes from './routes';

declare module 'vue-router' {
  interface RouteMeta {
    public?: boolean;
    guestOnly?: boolean;
    requiresWorkspace?: boolean;
    title?: string;
  }
}

export default defineRouter(({ store }) => {
  const createHistory =
    import.meta.env.QUASAR_VUE_ROUTER_MODE === 'history' ? createWebHistory : createWebHashHistory;

  const router = createRouter({
    scrollBehavior: () => ({ left: 0, top: 0 }),
    routes,
    history: createHistory(import.meta.env.QUASAR_VUE_ROUTER_BASE),
  });

  router.beforeEach((to) => {
    const workspaces = useWorkspaceStore(store);
    return resolveNavigation(to, {
      getMe: () => queryClient.ensureQueryData(meQuery),
      getWorkspaces: () => queryClient.ensureQueryData(myWorkspacesQuery),
      reconcileWorkspace: (ids) => workspaces.reconcile(ids),
    });
  });

  router.afterEach((to) => {
    document.title = to.meta.title ? `${to.meta.title} · ToloLink` : 'ToloLink';
  });

  return router;
});
