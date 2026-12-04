/**
 * Navigation rules, kept free of Vue Router and Quasar so they are unit-testable.
 *
 * Route meta:
 * - `public`: reachable without signing in.
 * - `guestOnly`: signed-in users are sent to the dashboard instead (sign-in, register).
 * - `requiresWorkspace` (default `true` for private routes): the user needs a
 *   workspace; without any they are sent to create one.
 */
import type { Me, MyWorkspace } from '@/api/types';

export interface GuardTarget {
  fullPath: string;
  name?: string | symbol | null | undefined;
  meta: { public?: boolean; guestOnly?: boolean; requiresWorkspace?: boolean };
}

export interface GuardDeps {
  getMe: () => Promise<Me | null>;
  getWorkspaces: () => Promise<MyWorkspace[]>;
  /** Make the remembered workspace valid for these ids; returns the chosen one. */
  reconcileWorkspace: (ids: string[]) => string | null;
}

export type GuardResult = true | { name: string; query?: Record<string, string> };

export async function resolveNavigation(to: GuardTarget, deps: GuardDeps): Promise<GuardResult> {
  const me = await deps.getMe();

  if (to.meta.public) {
    return me && to.meta.guestOnly ? { name: 'home' } : true;
  }
  if (!me) {
    return to.fullPath === '/'
      ? { name: 'sign-in' }
      : { name: 'sign-in', query: { redirect: to.fullPath } };
  }

  const workspaces = await deps.getWorkspaces();
  const current = deps.reconcileWorkspace(workspaces.map((w) => w.id));
  if (to.meta.requiresWorkspace !== false && !current) {
    return { name: 'workspace-new' };
  }
  return true;
}
