import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';

import { createWorkspace, fetchMyWorkspaces, fetchWorkspace } from './api';
import { highestRole, hasRole, type Role } from './roles';
import { useWorkspaceStore, wsKey } from './store';

export const myWorkspacesKey = ['me', 'workspaces'] as const;
export const myWorkspacesQuery = { queryKey: myWorkspacesKey, queryFn: fetchMyWorkspaces };

export function useMyWorkspaces() {
  return useQuery(myWorkspacesQuery);
}

export function useCreateWorkspace() {
  const qc = useQueryClient();
  const store = useWorkspaceStore();
  return useMutation({
    mutationFn: createWorkspace,
    onSuccess: async (id) => {
      await qc.invalidateQueries({ queryKey: myWorkspacesKey });
      store.select(id);
    },
  });
}

/** The current workspace as listed in the caller's memberships, with their role in it. */
export function useCurrentWorkspace() {
  const store = useWorkspaceStore();
  const list = useMyWorkspaces();
  const workspace = computed(() => list.data.value?.find((w) => w.id === store.currentId) ?? null);
  const role = computed(() => highestRole(workspace.value?.roles ?? []));
  const can = (minimum: Role) => hasRole(workspace.value?.roles ?? [], minimum);
  return { workspace, role, can, isLoading: list.isLoading };
}

export function useWorkspaceDetails() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'details')),
    queryFn: () => fetchWorkspace(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}
