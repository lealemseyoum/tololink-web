/** The single TanStack Query client: server data lives here, not in Pinia. */
import { QueryClient } from '@tanstack/vue-query';

import { ApiError } from './errors';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // Retrying never helps for 4xx answers; retry network errors and 5xx once.
        retry: (count, err) =>
          !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 1,
      },
    },
  });
}

export const queryClient = createQueryClient();
