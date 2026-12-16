/**
 * Workspace roles, mirroring the backend (`tololink.modules.accounts.roles`):
 * Owner > Admin > Editor > Viewer. The UI hides actions a role cannot do;
 * the backend still enforces every check.
 */
export const ROLES = ['viewer', 'editor', 'admin', 'owner'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Owner',
  admin: 'Admin',
  editor: 'Editor',
  viewer: 'Viewer',
};

/** Rank of the highest workspace role in `roles` (-1 when none). */
export function rankOf(roles: readonly string[]): number {
  return Math.max(-1, ...roles.map((r) => ROLES.indexOf(r as Role)));
}

/** The highest workspace role in `roles`, or `null`. */
export function highestRole(roles: readonly string[]): Role | null {
  const rank = rankOf(roles);
  return rank < 0 ? null : (ROLES[rank] ?? null);
}

export function hasRole(roles: readonly string[], minimum: Role): boolean {
  return rankOf(roles) >= ROLES.indexOf(minimum);
}
