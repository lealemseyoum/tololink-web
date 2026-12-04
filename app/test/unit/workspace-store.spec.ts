import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';

import { useWorkspaceStore } from '@/features/workspaces/store';

describe('workspace store', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('remembers the chosen workspace', () => {
    useWorkspaceStore().select('w2');
    setActivePinia(createPinia());
    expect(useWorkspaceStore().currentId).toBe('w2');
  });

  it('keeps a valid choice and replaces a stale one', () => {
    const store = useWorkspaceStore();
    store.select('w2');
    expect(store.reconcile(['w1', 'w2'])).toBe('w2');
    expect(store.reconcile(['w1', 'w3'])).toBe('w1');
    expect(store.reconcile([])).toBeNull();
    expect(localStorage.getItem('tololink.workspace')).toBeNull();
  });
});
