import { describe, expect, it, vi } from 'vitest';

import type { Me, MyWorkspace } from '@/api/types';
import { resolveNavigation, type GuardDeps, type GuardTarget } from '@/router/guard';

const me = { user_id: 'u1', email: 'a@example.com' } as Me;
const ws = (id: string) => ({ id, name: id, roles: ['owner'] }) as MyWorkspace;

function deps(
  user: Me | null,
  workspaces: MyWorkspace[] = [],
  current: string | null = null,
): GuardDeps {
  return {
    getMe: () => Promise.resolve(user),
    getWorkspaces: () => Promise.resolve(workspaces),
    reconcileWorkspace: vi.fn((ids: string[]) =>
      current && ids.includes(current) ? current : (ids[0] ?? null),
    ),
  };
}

const to = (fullPath: string, meta: GuardTarget['meta'] = {}): GuardTarget => ({ fullPath, meta });

describe('resolveNavigation', () => {
  it('lets anyone open public pages', async () => {
    expect(
      await resolveNavigation(to('/sign-in', { public: true, guestOnly: true }), deps(null)),
    ).toBe(true);
  });

  it('sends signed-in users away from guest-only pages', async () => {
    expect(
      await resolveNavigation(to('/sign-in', { public: true, guestOnly: true }), deps(me)),
    ).toEqual({
      name: 'home',
    });
  });

  it('asks for sign-in and remembers where the user was going', async () => {
    expect(await resolveNavigation(to('/links?q=x'), deps(null))).toEqual({
      name: 'sign-in',
      query: { redirect: '/links?q=x' },
    });
    expect(await resolveNavigation(to('/'), deps(null))).toEqual({ name: 'sign-in' });
  });

  it('sends users without a workspace to create one', async () => {
    expect(await resolveNavigation(to('/links'), deps(me, []))).toEqual({ name: 'workspace-new' });
    expect(
      await resolveNavigation(to('/workspaces/new', { requiresWorkspace: false }), deps(me, [])),
    ).toBe(true);
  });

  it('picks a valid workspace', async () => {
    const d = deps(me, [ws('a'), ws('b')], 'b');
    expect(await resolveNavigation(to('/'), d)).toBe(true);
    expect(d.reconcileWorkspace).toHaveBeenCalledWith(['a', 'b']);
  });
});
