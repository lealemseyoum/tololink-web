import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';

import { fetchMe, register, signIn, signOut, verifySecondFactor } from './api';

export const meKey = ['me'] as const;

export const meQuery = { queryKey: meKey, queryFn: fetchMe, staleTime: 5 * 60_000 };

export function useMe() {
  return useQuery(meQuery);
}

export function useSignIn() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: signIn,
    // A new identity: drop everything cached for the previous one.
    onSuccess: () => qc.clear(),
  });
}

export function useVerifySecondFactor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: verifySecondFactor,
    onSuccess: () => qc.clear(),
  });
}

export function useRegister() {
  return useMutation({ mutationFn: register });
}

export function useSignOut() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: signOut,
    onSettled: () => qc.clear(),
  });
}
