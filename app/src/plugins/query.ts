/**
 * Installs TanStack Query and sends the user to sign-in when the session ends
 * (any query or mutation answered 401, except the 401s that keep the session:
 * a wrong current password, or a request to confirm the password again), and opens the
 * upgrade dialog when any call answers "your plan does not allow this".
 */
import { VueQueryPlugin } from '@tanstack/vue-query';
import type { App } from 'vue';
import type { Router } from 'vue-router';

import { ApiError } from '@/api/errors';
import { queryClient } from '@/api/queryClient';
import { meKey } from '@/features/auth/queries';
import { showLimitPrompt } from '@/features/billing/limitPrompt';
import { isPlanLimit } from '@/features/billing/upgrade';

/** 401 answers that do not mean "signed out". */
const SESSION_KEPT = new Set(['step_up_required', 'invalid_credentials']);

export function installQuery(app: App, router: Router) {
  app.use(VueQueryPlugin, { queryClient });

  const onError = (err: unknown) => {
    if (isPlanLimit(err)) {
      showLimitPrompt(err);
      return;
    }
    if (!(err instanceof ApiError) || err.status !== 401 || SESSION_KEPT.has(err.code)) return;
    const current = router.currentRoute.value;
    if (current.meta.public) return;
    queryClient.setQueryData(meKey, null);
    void router.replace({ name: 'sign-in', query: { redirect: current.fullPath } });
  };
  queryClient.getQueryCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error);
  });
  queryClient.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error);
  });
}
