import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, onScopeDispose, ref, watch, type MaybeRefOrGetter, toValue } from 'vue';

import type { Qr, QrIn, QrPatch } from '@/api/types';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import {
  createQr,
  deleteQr,
  fetchQrImage,
  listQr,
  QR_PAGE_SIZE,
  removeLogo,
  setLogo,
  updateQr,
  type QrFilters,
} from './api';

const qrKey = (ws: string | null) => wsKey(ws, 'qr');

export function useQrCodes(filters: MaybeRefOrGetter<QrFilters>) {
  const store = useWorkspaceStore();
  return useInfiniteQuery({
    queryKey: computed(() => [...qrKey(store.currentId), 'list', { ...toValue(filters) }]),
    queryFn: ({ pageParam }) => listQr(store.currentId!, toValue(filters), pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.length < QR_PAGE_SIZE ? undefined : pages.length * QR_PAGE_SIZE,
    enabled: computed(() => !!store.currentId),
  });
}

export function useQrMutations() {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  const ws = () => store.currentId!;
  const refresh = () => qc.invalidateQueries({ queryKey: qrKey(store.currentId) });

  return {
    // A website code may create a short link too.
    create: useMutation({
      mutationFn: (body: QrIn) => createQr(ws(), body),
      onSuccess: () =>
        Promise.all([
          refresh(),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'links') }),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'usage') }),
        ]),
    }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: QrPatch }) => updateQr(ws(), id, patch),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => deleteQr(ws(), id),
      onSuccess: () =>
        Promise.all([
          refresh(),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'usage') }),
        ]),
    }),
    setLogo: useMutation({
      mutationFn: ({ id, file }: { id: string; file: Blob }) => setLogo(ws(), id, file),
      onSuccess: refresh,
    }),
    removeLogo: useMutation({
      mutationFn: (id: string) => removeLogo(ws(), id),
      onSuccess: refresh,
    }),
  };
}

/**
 * An object URL of the QR code's SVG for `<img src>`. The key includes
 * `updated_at`, so a redesigned code is fetched again; URLs are revoked when
 * replaced or when the component goes away.
 */
export function useQrImageUrl(qr: MaybeRefOrGetter<Qr>) {
  const store = useWorkspaceStore();
  const image = useQuery({
    queryKey: computed(() => {
      const q = toValue(qr);
      return [...qrKey(store.currentId), 'image', q.id, q.updated_at];
    }),
    queryFn: () => fetchQrImage(store.currentId!, toValue(qr).id, 'svg'),
    enabled: computed(() => !!store.currentId),
    staleTime: Infinity,
  });
  const url = ref<string | null>(null);
  watch(
    () => image.data.value,
    (blob) => {
      if (url.value) URL.revokeObjectURL(url.value);
      url.value = blob ? URL.createObjectURL(blob) : null;
    },
    { immediate: true },
  );
  onScopeDispose(() => {
    if (url.value) URL.revokeObjectURL(url.value);
  });
  return { url, isLoading: image.isLoading, isError: image.isError };
}
