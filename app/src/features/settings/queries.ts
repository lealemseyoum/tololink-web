import { useMutation, useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed } from 'vue';

import type { ApiKeyIn, Profile, WorkspaceRole } from '@/api/types';
import { myWorkspacesKey } from '@/features/workspaces/queries';
import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';
import { withReauth } from '@/features/auth/reauth';
import { saveBlob } from '@/shared/saveBlob';

import * as settings from './api';

// --- installation -----------------------------------------------------------------------

export function useInstance() {
  return useQuery({
    queryKey: ['instance'],
    queryFn: settings.fetchInstance,
    staleTime: 60 * 60_000,
  });
}

// --- account ----------------------------------------------------------------------------

const profileKey = ['me', 'profile'] as const;
const mfaKey = ['me', 'mfa'] as const;
const sessionsKey = ['me', 'sessions'] as const;

export function useProfile() {
  return useQuery({ queryKey: profileKey, queryFn: settings.fetchProfile });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Profile>) => settings.updateProfile(patch),
    onSuccess: (profile) => qc.setQueryData(profileKey, profile),
  });
}

export function useChangePassword() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) =>
      withReauth(() => settings.changePassword(current, next)),
    onSuccess: () => qc.invalidateQueries({ queryKey: sessionsKey }),
  });
}

/** Download the person's data as a JSON file. */
export function useDownloadMyData() {
  return useMutation({
    mutationFn: async () => {
      const data = await withReauth(settings.downloadMyData);
      saveBlob(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
        'my-tololink-data.json',
      );
    },
  });
}

/** Erase the account; the caller then leaves for the sign-in page (the session is gone). */
export function useDeleteAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => withReauth(settings.deleteAccount),
    onSuccess: () => qc.clear(),
  });
}

export function useMfa() {
  return useQuery({ queryKey: mfaKey, queryFn: settings.fetchMfa });
}

export function useMfaMutations() {
  const qc = useQueryClient();
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: mfaKey }),
      qc.invalidateQueries({ queryKey: sessionsKey }),
    ]);
  return {
    begin: useMutation({ mutationFn: () => withReauth(settings.beginTotp) }),
    confirm: useMutation({
      mutationFn: (code: string) => withReauth(() => settings.confirmTotp(code)),
      onSuccess: refresh,
    }),
    disable: useMutation({
      mutationFn: (code: string) => withReauth(() => settings.disableTotp(code)),
      onSuccess: refresh,
    }),
    regenerate: useMutation({
      mutationFn: (code: string) => withReauth(() => settings.regenerateRecoveryCodes(code)),
      onSuccess: refresh,
    }),
  };
}

export function useSessions() {
  return useQuery({ queryKey: sessionsKey, queryFn: settings.fetchSessions });
}

export function useSessionMutations() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: sessionsKey });
  return {
    revoke: useMutation({ mutationFn: settings.revokeSession, onSuccess: refresh }),
    signOutOthers: useMutation({ mutationFn: settings.signOutOthers, onSuccess: refresh }),
  };
}

// --- workspace --------------------------------------------------------------------------

export function useTimeZone() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'time-zone')),
    queryFn: () => settings.fetchTimeZone(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

export function useWorkspaceGeneralMutations() {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  return {
    rename: useMutation({
      mutationFn: (name: string) => settings.renameWorkspace(store.currentId!, name),
      onSuccess: () =>
        Promise.all([
          qc.invalidateQueries({ queryKey: myWorkspacesKey }),
          qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'details') }),
        ]),
    }),
    timeZone: useMutation({
      mutationFn: (tz: string) => settings.updateTimeZone(store.currentId!, tz),
      // Reports are bucketed by the time zone: refetch everything of this workspace.
      onSuccess: () => qc.invalidateQueries({ queryKey: wsKey(store.currentId) }),
    }),
  };
}

export function useMembers() {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'members')),
    queryFn: () => settings.fetchMembers(store.currentId!),
    enabled: computed(() => !!store.currentId),
  });
}

/** Pending invitations; only Admins may list them (`enabled`). */
export function useInvitations(enabled: () => boolean) {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'invitations')),
    queryFn: () => settings.fetchInvitations(store.currentId!),
    enabled: computed(() => !!store.currentId && enabled()),
  });
}

export function useMemberMutations() {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  const ws = () => store.currentId!;
  const refresh = () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'members') }),
      qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'invitations') }),
      qc.invalidateQueries({ queryKey: myWorkspacesKey }),
    ]);
  return {
    setRole: useMutation({
      mutationFn: ({ userId, role }: { userId: string; role: WorkspaceRole }) =>
        settings.setMemberRole(ws(), userId, role),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (userId: string) => settings.removeMember(ws(), userId),
      onSuccess: refresh,
    }),
    transfer: useMutation({
      mutationFn: (userId: string) => withReauth(() => settings.transferOwnership(ws(), userId)),
      onSuccess: refresh,
    }),
    invite: useMutation({
      mutationFn: ({ email, role }: { email: string; role: Exclude<WorkspaceRole, 'owner'> }) =>
        settings.invite(ws(), email, role),
      onSuccess: refresh,
    }),
    withdraw: useMutation({
      mutationFn: (invitationId: string) => settings.withdrawInvitation(ws(), invitationId),
      onSuccess: refresh,
    }),
  };
}

export function useApiKeys(enabled: () => boolean) {
  const store = useWorkspaceStore();
  return useQuery({
    queryKey: computed(() => wsKey(store.currentId, 'api-keys')),
    queryFn: () => settings.fetchApiKeys(store.currentId!),
    enabled: computed(() => !!store.currentId && enabled()),
  });
}

export function useApiKeyMutations() {
  const store = useWorkspaceStore();
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: wsKey(store.currentId, 'api-keys') });
  return {
    create: useMutation({
      mutationFn: (body: ApiKeyIn) =>
        withReauth(() => settings.createApiKey(store.currentId!, body)),
      onSuccess: refresh,
    }),
    revoke: useMutation({
      mutationFn: (keyId: string) => settings.revokeApiKey(store.currentId!, keyId),
      onSuccess: refresh,
    }),
  };
}
