/** Workspaces are authkit organisations; ToloLink adds plan and ownership routes. */
import { api, inWorkspace, unwrap } from '@/api/client';
import type { MyWorkspace, Workspace } from '@/api/types';

export async function fetchMyWorkspaces(): Promise<MyWorkspace[]> {
  return unwrap(api.GET('/api/v1/auth/me/orgs'));
}

/** Create a workspace; the caller becomes its Owner. Returns its id. */
export async function createWorkspace(name: string): Promise<string> {
  const org = await unwrap(api.POST('/api/v1/auth/orgs', { body: { name } }));
  return org.id;
}

export async function fetchWorkspace(workspaceId: string): Promise<Workspace> {
  return unwrap(api.GET('/api/v1/workspaces/current', inWorkspace(workspaceId)));
}
