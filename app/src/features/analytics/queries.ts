import { keepPreviousData, useQuery } from '@tanstack/vue-query';
import { computed, type MaybeRefOrGetter, toValue } from 'vue';

import { useWorkspaceStore, wsKey } from '@/features/workspaces/store';

import { fetchReport, type ReportExtra, type ReportName } from './api';
import { toApiQuery, viewerTimeZone, type ReportFilters } from './filters';

export function useReport(
  name: ReportName,
  filters: MaybeRefOrGetter<ReportFilters>,
  extra: MaybeRefOrGetter<ReportExtra> = {},
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const store = useWorkspaceStore();
  const tz = viewerTimeZone();
  return useQuery({
    queryKey: computed(() => [
      ...wsKey(store.currentId, 'analytics', name),
      toApiQuery(toValue(filters), tz),
      toValue(extra),
    ]),
    queryFn: () =>
      fetchReport(store.currentId!, name, toApiQuery(toValue(filters), tz), toValue(extra)),
    enabled: computed(() => !!store.currentId && toValue(enabled)),
    // Keep the last report on screen while a new filter loads.
    placeholderData: keepPreviousData,
  });
}
