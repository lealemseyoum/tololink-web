import { watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

/**
 * Opens a page's create form when the URL carries `?create=1` (set by
 * "Create new" and its shortcuts), then drops the flag so a reload or the
 * back button does not open it again.
 */
export function useCreateQuery(open: () => void, allowed: () => boolean) {
  const route = useRoute();
  const router = useRouter();
  watch(
    () => [route.query.create, allowed()] as const,
    ([flag, ok]) => {
      if (flag !== '1' || !ok) return;
      open();
      void router.replace({ query: { ...route.query, create: undefined } });
    },
    { immediate: true },
  );
}
