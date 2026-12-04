/**
 * Which workspace the dashboard is acting in (UI state, so Pinia).
 *
 * The choice is remembered per browser. Server data stays in TanStack Query;
 * workspace-scoped query keys start with `['ws', workspaceId]`, so switching
 * workspaces never shows another workspace's cached data.
 */
import { defineStore } from 'pinia';
import { ref } from 'vue';

const STORAGE_KEY = 'tololink.workspace';

function readStored(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export const useWorkspaceStore = defineStore('workspace', () => {
  const currentId = ref<string | null>(readStored());

  function select(id: string | null) {
    currentId.value = id;
    try {
      if (id) globalThis.localStorage?.setItem(STORAGE_KEY, id);
      else globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch {
      // Storage may be unavailable (private mode); the choice then lasts for this page only.
    }
  }

  /** Keep the current choice if it is still one of `ids`, else pick the first. */
  function reconcile(ids: readonly string[]): string | null {
    const next =
      currentId.value && ids.includes(currentId.value) ? currentId.value : (ids[0] ?? null);
    if (next !== currentId.value) select(next);
    return next;
  }

  return { currentId, select, reconcile };
});

/** Query-key prefix for data that belongs to one workspace. */
export function wsKey(workspaceId: string | null, ...rest: unknown[]) {
  return ['ws', workspaceId, ...rest] as const;
}
