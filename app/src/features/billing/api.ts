/** Plans and what the current workspace's plan allows (payments come later). */
import { api, inWorkspace, unwrap } from '@/api/client';
import type { Entitlements, Plan, Usage } from '@/api/types';

export async function fetchPlans(): Promise<Plan[]> {
  return unwrap(api.GET('/api/v1/plans'));
}

export async function fetchEntitlements(workspaceId: string): Promise<Entitlements> {
  return unwrap(api.GET('/api/v1/workspaces/current/entitlements', inWorkspace(workspaceId)));
}

/** Used and allowed for the counted limits (links this month, dynamic QR codes, pages). */
export async function fetchUsage(workspaceId: string): Promise<Usage[]> {
  return unwrap(api.GET('/api/v1/workspaces/current/usage', inWorkspace(workspaceId)));
}

/** Human labels for the backend's limit keys (`tololink.modules.plans.keys`). */
export const LIMIT_LABELS: Record<string, string> = {
  'links.per_month': 'Links per month',
  'qr.dynamic.max': 'Dynamic QR codes',
  'members.max': 'Team members',
  'analytics.history_days': 'Analytics history (days)',
  'pages.max': 'Pages',
};

/** Human labels for the backend's capability keys. */
export const CAPABILITY_LABELS: Record<string, string> = {
  'export.xlsx': 'Excel export',
  'export.csv': 'CSV export',
  api_keys: 'API keys',
  'qr.logo': 'Logos on QR codes',
  'pages.custom_branding': 'Pages without "Made with ToloLink"',
};
