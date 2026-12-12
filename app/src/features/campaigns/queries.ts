import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, type MaybeRefOrGetter, toValue } from 'vue';

import type { CampaignIn, CampaignPatch } from '@/api/types';
import { toApiQuery, viewerTimeZone, type ReportFilters } from '@/features/analytics/filters';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import {
  addCampaignLinks,
  addCampaignPages,
  campaignLinks,
  campaignPages,
  campaignQrCodes,
  campaignReport,
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  removeCampaignLink,
  removeCampaignPage,
  updateCampaign,
} from './api';

const campaignsKey = (ws: string | null) => wsKey(ws, 'campaigns');

export function useCampaigns() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => [...campaignsKey(store.currentId), 'list']),
    queryFn: () => listCampaigns(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

/** One campaign and what is in it. */
export function useCampaign(id: MaybeRefOrGetter<string | null>) {
  const store = useWorkspaceStore();
  const ready = computed(() => !!store.currentId && !!toValue(id));
  const key = (part: string) =>
    computed(() => [...campaignsKey(store.currentId), 'one', toValue(id), part]);
  return {
    campaign: useQuery({
      queryKey: key('details'),
      queryFn: () => getCampaign(store.currentId!, toValue(id)!),
      enabled: ready,
    }),
    links: useQuery({
      queryKey: key('links'),
      queryFn: () => campaignLinks(store.currentId!, toValue(id)!),
      enabled: ready,
    }),
    qrCodes: useQuery({
      queryKey: key('qr'),
      queryFn: () => campaignQrCodes(store.currentId!, toValue(id)!),
      enabled: ready,
    }),
    pages: useQuery({
      queryKey: key('pages'),
      queryFn: () => campaignPages(store.currentId!, toValue(id)!),
      enabled: ready,
    }),
  };
}

export function useCampaignReport(
  id: MaybeRefOrGetter<string | null>,
  filters: MaybeRefOrGetter<ReportFilters>,
) {
  const store = useWorkspaceStore();
  const tz = viewerTimeZone();
  return useQuery({
    queryKey: computed(() => [
      ...wsKey(store.currentId, 'analytics', 'campaign'),
      toValue(id),
      toApiQuery(toValue(filters), tz),
    ]),
    queryFn: () => campaignReport(store.currentId!, toValue(id)!, toApiQuery(toValue(filters), tz)),
    enabled: computed(() => !!store.currentId && !!toValue(id)),
    placeholderData: keepPreviousData,
  });
}

export function useCampaignMutations() {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  const ws = () => store.currentId!;
  // Membership changes a link's UTM values and the campaign's report too.
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: campaignsKey(store.currentId) }),
      qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'analytics') }),
      qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'links') }),
    ]);
  return {
    create: useMutation({
      mutationFn: (body: CampaignIn) => createCampaign(ws(), body),
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: CampaignPatch }) =>
        updateCampaign(ws(), id, patch),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => deleteCampaign(ws(), id),
      onSuccess: refresh,
    }),
    addLinks: useMutation({
      mutationFn: ({ id, linkIds }: { id: string; linkIds: number[] }) =>
        addCampaignLinks(ws(), id, linkIds),
      onSuccess: refresh,
    }),
    removeLink: useMutation({
      mutationFn: ({ id, linkId }: { id: string; linkId: number }) =>
        removeCampaignLink(ws(), id, linkId),
      onSuccess: refresh,
    }),
    addPages: useMutation({
      mutationFn: ({ id, pageIds }: { id: string; pageIds: string[] }) =>
        addCampaignPages(ws(), id, pageIds),
      onSuccess: refresh,
    }),
    removePage: useMutation({
      mutationFn: ({ id, pageId }: { id: string; pageId: string }) =>
        removeCampaignPage(ws(), id, pageId),
      onSuccess: refresh,
    }),
  };
}
