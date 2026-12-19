import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, type MaybeRefOrGetter, toValue } from 'vue';

import type { LinkIn, LinkPatch } from '@/api/types';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import {
  createLink,
  createLinks,
  deleteLink,
  getLink,
  listLinks,
  listUtmTemplates,
  setArchived,
  updateLink,
  type LinkFilters,
} from './api';

const linksKey = (ws: string | null) => wsKey(ws, 'links');

export function useLinks(filters: MaybeRefOrGetter<LinkFilters>) {
  const store = useWorkspaceStore();
  return useInfiniteQuery({
    queryKey: computed(() => [...linksKey(store.currentId), 'list', { ...toValue(filters) }]),
    queryFn: ({ pageParam }) => listLinks(store.currentId!, toValue(filters), pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_before ?? undefined,
    enabled: computed(() => !!store.currentId),
  });
}

/** One link; nothing is fetched while `id` is null. */
export function useLink(id: MaybeRefOrGetter<number | null>) {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => [...linksKey(store.currentId), 'one', toValue(id)]),
    queryFn: () => getLink(store.currentId!, toValue(id)!),
    enabled: computed(() => !!store.currentId && toValue(id) != null),
  });
}

/** Mutations of the current workspace's links; each refreshes every cached link list. */
export function useLinkMutations() {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: linksKey(store.currentId) });
  const ws = () => store.currentId!;

  return {
    create: useMutation({
      mutationFn: (body: LinkIn) => createLink(ws(), body),
      onSuccess: () =>
        Promise.all([
          refresh(),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'usage') }),
        ]),
    }),
    createMany: useMutation({
      mutationFn: (bodies: LinkIn[]) => createLinks(ws(), bodies),
      onSettled: () =>
        Promise.all([
          refresh(),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'usage') }),
        ]),
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: number; patch: LinkPatch }) => updateLink(ws(), id, patch),
      onSuccess: refresh,
    }),
    archive: useMutation({
      mutationFn: ({ id, archived }: { id: number; archived: boolean }) =>
        setArchived(ws(), id, archived),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: number) => deleteLink(ws(), id),
      // The link's QR code is deleted with it.
      onSuccess: () =>
        Promise.all([
          refresh(),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'qr') }),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'usage') }),
        ]),
    }),
  };
}

export function useUtmTemplates() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'utm-templates')),
    queryFn: () => listUtmTemplates(store.currentId!),
    enabled: computed(() => !!store.currentId),
    staleTime: 5 * 60_000,
  });
}
