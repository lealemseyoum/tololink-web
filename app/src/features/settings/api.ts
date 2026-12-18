/**
 * Account and workspace settings.
 *
 * Most of these are authkit's routes under `/api/v1/auth` (profile, password,
 * two-step verification, devices, member roles, invitations, API keys);
 * ToloLink adds the members list with emails, sending invitations without
 * email, `/instance`, ownership transfer and the workspace time zone.
 */
import { api, inWorkspace, unwrap } from '@/api/client';
import type {
  ApiKeyIn,
  Instance,
  OrgApiKey,
  PendingInvitation,
  Profile,
  Session,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceRole,
} from '@/api/types';

// --- your data --------------------------------------------------------------------------

/** Everything authkit and ToloLink hold about the signed-in person. Needs a recent sign-in. */
export async function downloadMyData(): Promise<unknown> {
  return unwrap(api.GET('/api/v1/auth/me/data'));
}

/** Erase the account. Needs a recent sign-in (and the second factor when it is on). */
export async function deleteAccount(): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/me/delete', { body: { confirm: DELETE_PHRASE } }));
}

/** What authkit wants typed back before it erases an account. */
export const DELETE_PHRASE = 'delete my account';

// --- installation -----------------------------------------------------------------------

export async function fetchInstance(): Promise<Instance> {
  return unwrap(api.GET('/api/v1/instance'));
}

// --- account ----------------------------------------------------------------------------

export async function fetchProfile(): Promise<Profile> {
  return unwrap(api.GET('/api/v1/auth/me/profile'));
}

/** Change some profile fields; `null` clears one. */
export async function updateProfile(patch: Partial<Profile>): Promise<Profile> {
  return unwrap(api.PATCH('/api/v1/auth/me/profile', { body: patch }));
}

/** Signs out the user's other devices. Needs a recent sign-in. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await unwrap(
    api.POST('/api/v1/auth/password/change', {
      body: { current_password: currentPassword, new_password: newPassword },
    }),
  );
}

export interface MfaStatus {
  enabled: boolean;
  methods: string[];
  available: string[];
  recovery_codes_left: number;
}

export interface TotpEnrollment {
  secret: string;
  otpauth_uri: string;
  /** The URI as a QR code (SVG document), when the server can draw one. */
  qr_svg?: string;
}

export async function fetchMfa(): Promise<MfaStatus> {
  return (await unwrap(api.GET('/api/v1/auth/me/mfa'))) as MfaStatus;
}

/** Start adding an authenticator app (needs a recent sign-in). */
export async function beginTotp(): Promise<TotpEnrollment> {
  return (await unwrap(api.POST('/api/v1/auth/me/mfa/totp'))) as TotpEnrollment;
}

/** Turn the authenticator on with a current code; returns the recovery codes (shown once). */
export async function confirmTotp(code: string): Promise<string[]> {
  const data = (await unwrap(api.POST('/api/v1/auth/me/mfa/totp/confirm', { body: { code } }))) as {
    recovery_codes: string[];
  };
  return data.recovery_codes;
}

/** Turn two-step verification off with an authenticator or recovery code. */
export async function disableTotp(code: string): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/me/mfa/totp/disable', { body: { code } }));
}

/** Replace the recovery codes (needs a current authenticator code). */
export async function regenerateRecoveryCodes(code: string): Promise<string[]> {
  const data = (await unwrap(
    api.POST('/api/v1/auth/me/mfa/recovery-codes', { body: { code } }),
  )) as { recovery_codes: string[] };
  return data.recovery_codes;
}

export async function fetchSessions(): Promise<Session[]> {
  return unwrap(api.GET('/api/v1/auth/me/sessions'));
}

export async function revokeSession(sessionId: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/auth/me/sessions/{session_id}', {
      params: { path: { session_id: sessionId } },
    }),
  );
}

/** Sign out every device except this one. */
export async function signOutOthers(): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/sign-out-everywhere'));
}

// --- workspace --------------------------------------------------------------------------

export async function renameWorkspace(workspaceId: string, name: string): Promise<void> {
  await unwrap(
    api.PATCH('/api/v1/auth/orgs/{org_id}', {
      params: { path: { org_id: workspaceId } },
      body: { name },
    }),
  );
}

export async function fetchTimeZone(workspaceId: string): Promise<string> {
  const data = await unwrap(api.GET('/api/v1/analytics/settings', inWorkspace(workspaceId)));
  return data.time_zone;
}

export async function updateTimeZone(workspaceId: string, timeZone: string): Promise<string> {
  const data = await unwrap(
    api.PUT('/api/v1/analytics/settings', {
      ...inWorkspace(workspaceId),
      body: { time_zone: timeZone },
    }),
  );
  return data.time_zone;
}

export async function fetchMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  return unwrap(api.GET('/api/v1/workspaces/current/members', inWorkspace(workspaceId)));
}

export async function setMemberRole(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
): Promise<void> {
  await unwrap(
    api.PUT('/api/v1/auth/orgs/{org_id}/members/{user_id}', {
      params: { path: { org_id: workspaceId, user_id: userId } },
      body: { roles: [role] },
    }),
  );
}

/** Remove a member, or leave the workspace when `userId` is the caller. */
export async function removeMember(workspaceId: string, userId: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/auth/orgs/{org_id}/members/{user_id}', {
      params: { path: { org_id: workspaceId, user_id: userId } },
    }),
  );
}

/** Make another member the Owner; the caller becomes an Admin (needs a recent sign-in). */
export async function transferOwnership(workspaceId: string, userId: string): Promise<void> {
  await unwrap(
    api.POST('/api/v1/auth/orgs/{org_id}/owner', {
      params: { path: { org_id: workspaceId } },
      body: { user_id: userId, previous_owner_roles: ['admin'] },
    }),
  );
}

export async function fetchInvitations(workspaceId: string): Promise<PendingInvitation[]> {
  return unwrap(
    api.GET('/api/v1/auth/orgs/{org_id}/invitations', {
      params: { path: { org_id: workspaceId } },
    }),
  );
}

/** Invite by email. Without email delivery the answer carries the `link` to pass on. */
export async function invite(
  workspaceId: string,
  email: string,
  role: Exclude<WorkspaceRole, 'owner'>,
): Promise<WorkspaceInvitation> {
  return unwrap(
    api.POST('/api/v1/workspaces/current/invitations', {
      ...inWorkspace(workspaceId),
      body: { email, role },
    }),
  );
}

export async function withdrawInvitation(workspaceId: string, invitationId: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/auth/orgs/{org_id}/invitations/{invitation_id}', {
      params: { path: { org_id: workspaceId, invitation_id: invitationId } },
    }),
  );
}

export interface InvitationPreview {
  org_name: string;
  email: string;
  roles: string[];
}

export async function previewInvitation(token: string): Promise<InvitationPreview> {
  return (await unwrap(
    api.POST('/api/v1/auth/invitations/preview', { body: { token } }),
  )) as InvitationPreview;
}

/** Join the workspace; returns its id. */
export async function acceptInvitation(token: string): Promise<string> {
  const org = await unwrap(api.POST('/api/v1/auth/invitations/accept', { body: { token } }));
  return org.id;
}

export async function fetchApiKeys(workspaceId: string): Promise<OrgApiKey[]> {
  return unwrap(
    api.GET('/api/v1/auth/orgs/{org_id}/api-keys', { params: { path: { org_id: workspaceId } } }),
  );
}

/** Create a key; `key` (the secret) is in this answer only. Needs a recent sign-in. */
export async function createApiKey(
  workspaceId: string,
  body: ApiKeyIn,
): Promise<OrgApiKey & { key: string }> {
  return (await unwrap(
    api.POST('/api/v1/auth/orgs/{org_id}/api-keys', {
      params: { path: { org_id: workspaceId } },
      body,
    }),
  )) as OrgApiKey & { key: string };
}

export async function revokeApiKey(workspaceId: string, keyId: string): Promise<void> {
  await unwrap(
    api.DELETE('/api/v1/auth/orgs/{org_id}/api-keys/{key_id}', {
      params: { path: { org_id: workspaceId, key_id: keyId } },
    }),
  );
}

/** Scopes a workspace key can get, mirroring the backend's workspace permissions. */
export const API_KEY_SCOPES: { value: string; label: string }[] = [
  { value: 'links:read', label: 'Read links' },
  { value: 'links:write', label: 'Create and edit links' },
  { value: 'qr:read', label: 'Read QR codes' },
  { value: 'qr:write', label: 'Create and edit QR codes' },
  { value: 'campaigns:read', label: 'Read campaigns' },
  { value: 'campaigns:write', label: 'Create and edit campaigns' },
  { value: 'analytics:read', label: 'Read analytics' },
];
