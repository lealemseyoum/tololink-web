/**
 * Installs TanStack Query and sends the user to sign-in when the session ends
 * (any query or mutation answered 401).
 */
import { defineBoot } from '#q-app';
import { VueQueryPlugin } from '@tanstack/vue-query';

import { ApiError } from '@/api/errors';
import { queryClient } from '@/api/queryClient';
import { meKey } from '@/features/auth/queries';

export default defineBoot(({ app, router }) => {
  app.use(VueQueryPlugin, { queryClient });

  const onError = (err: unknown) => {
    if (!(err instanceof ApiError) || err.status !== 401) return;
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
});
