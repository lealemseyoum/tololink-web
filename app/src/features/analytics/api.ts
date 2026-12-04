/** Analytics reports (`/analytics/...`) and exports (`/exports`). */
import { api, inWorkspace, unwrap } from '@/api/client';
import type { ExportJob, Report } from '@/api/types';
import type { components } from '@/api/schema';

import type { ApiReportQuery, Interval } from './filters';

export type ReportName = 'overview' | 'traffic' | 'geography' | 'devices' | 'utm';

export interface ReportExtra {
  interval?: Interval;
  limit?: number;
}

export async function fetchReport(
  ws: string,
  name: ReportName,
  query: ApiReportQuery,
  extra: ReportExtra = {},
): Promise<Report> {
  const options = { ...inWorkspace(ws), params: { query: { ...query, ...extra } } };
  switch (name) {
    case 'overview':
      return unwrap(api.GET('/api/v1/analytics/overview', options));
    case 'traffic':
      return unwrap(api.GET('/api/v1/analytics/traffic', options));
    case 'geography':
      return unwrap(api.GET('/api/v1/analytics/geography', options));
    case 'devices':
      return unwrap(api.GET('/api/v1/analytics/devices', options));
    case 'utm':
      return unwrap(api.GET('/api/v1/analytics/utm', options));
  }
}

export type ExportRequest = components['schemas']['ExportIn'];

export async function requestExport(ws: string, body: ExportRequest): Promise<ExportJob> {
  return unwrap(api.POST('/api/v1/exports', { ...inWorkspace(ws), body }));
}

export async function getExport(ws: string, id: string): Promise<ExportJob> {
  return unwrap(
    api.GET('/api/v1/exports/{export_id}', {
      ...inWorkspace(ws),
      params: { path: { export_id: id } },
    }),
  );
}

export async function downloadExport(ws: string, id: string): Promise<Blob> {
  return unwrap(
    api.GET('/api/v1/exports/{export_id}/download', {
      ...inWorkspace(ws),
      params: { path: { export_id: id } },
      parseAs: 'blob',
    }),
  );
}
