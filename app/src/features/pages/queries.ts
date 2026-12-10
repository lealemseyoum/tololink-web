import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';

import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import { pagesApi } from './api';

export function usePagesContext() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'pages', 'context')),
    queryFn: () => pagesApi(store.currentId!).context(),
    enabled: computed(() => !!store.currentId),
  });
}

export function usePages() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'pages', 'list')),
    queryFn: () => pagesApi(store.currentId!).list(),
    enabled: computed(() => !!store.currentId),
  });
}
