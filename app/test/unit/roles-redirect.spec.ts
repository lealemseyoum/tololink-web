import { describe, expect, it } from 'vitest';

import { hasRole, highestRole } from '@/features/workspaces/roles';
import { safeRedirect } from '@/shared/redirect';

describe('workspace roles', () => {
  it('ranks owner > admin > editor > viewer', () => {
    expect(highestRole(['viewer', 'admin'])).toBe('admin');
    expect(highestRole(['something-else'])).toBeNull();
    expect(hasRole(['editor'], 'viewer')).toBe(true);
    expect(hasRole(['editor'], 'admin')).toBe(false);
  });
});

describe('safeRedirect', () => {
  it('only allows paths inside the app', () => {
    expect(safeRedirect('/links?q=1')).toBe('/links?q=1');
    expect(safeRedirect('https://evil.example')).toBe('/');
    expect(safeRedirect('//evil.example')).toBe('/');
    expect(safeRedirect('/\\evil.example')).toBe('/');
    expect(safeRedirect(undefined)).toBe('/');
  });
});
