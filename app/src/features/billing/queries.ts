import { useQuery } from '@tanstack/vue-query';
import { computed } from 'vue';

import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import { fetchEntitlements, fetchPlans, fetchUsage } from './api';

export function useEntitlements() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'entitlements')),
    queryFn: () => fetchEntitlements(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

/** Counted usage; creating a link, QR code or page invalidates `wsKey(..., 'usage')`. */
export function useUsage() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'usage')),
    queryFn: () => fetchUsage(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

export function usePlans() {
  return useQuery({ queryKey: ['plans'], queryFn: fetchPlans, staleTime: 60 * 60_000 });
}
