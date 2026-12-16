/**
 * Installs the Pages editor (tololink-pages) with ToloLink as its host: pages and images go
 * through ToloLink's API in the current workspace, "upgrade" opens ToloLink's plan page, and
 * each page's menu links to its analytics (views shown on the list come from analytics too).
 */
import type { App } from 'vue';
import type { Router } from 'vue-router';
import { TololinkPages } from '@tololink-pages/editor-plugin';
import '@tololink-pages/editor-plugin/style.css';
import '@tololink-pages/editor-plugin/fonts.css';

import { ApiError } from '@/api/errors';
import { queryClient } from '@/api/queryClient';
import { meKey } from '@/features/auth/queries';
import { fetchPageViews } from '@/features/pages/analytics';
import { pagesApi } from '@/features/pages/api';
import { createToloLinkPagesHost } from '@/features/pages/host';
import { useWorkspaceStore } from '@/features/workspaces/store';

export function installPages(app: App, router: Router) {
  const host = createToloLinkPagesHost({
    api: () => {
      const ws = useWorkspaceStore().currentId;
      if (!ws) throw new ApiError(400, 'org_required', 'Choose a workspace first.');
      return pagesApi(ws);
    },
    upgrade: () => void router.push({ name: 'settings-plan' }),
    views: (ids) => {
      const ws = useWorkspaceStore().currentId;
      return ws ? fetchPageViews(ws, ids) : Promise.resolve({});
    },
    analyticsRoute: (id) => ({ name: 'page-analytics', params: { id } }),
    onError: (err) => {
      // Same rule as the query boot file: a 401 here means the session ended.
      if (!(err instanceof ApiError) || err.status !== 401) return;
      queryClient.setQueryData(meKey, null);
      void router.replace({
        name: 'sign-in',
        query: { redirect: router.currentRoute.value.fullPath },
      });
    },
  });
  app.use(TololinkPages, { host });
}
