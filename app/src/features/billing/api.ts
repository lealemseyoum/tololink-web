/** Plans, what the current workspace's plan allows, and paying for a plan in birr (Chapa, ADR 0013). */
import { api, inWorkspace, unwrap } from '@/api/client';
import type { Checkout, CheckoutIn, Entitlements, Payment, Plan, Usage } from '@/api/types';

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

/** Start paying for one month or year of a plan; send the browser to the returned `checkout_url`. */
export async function createCheckout(workspaceId: string, body: CheckoutIn): Promise<Checkout> {
  return unwrap(api.POST('/api/v1/billing/checkout', { ...inWorkspace(workspaceId), body }));
}

export async function fetchPayments(workspaceId: string): Promise<Payment[]> {
  return unwrap(api.GET('/api/v1/billing/payments', inWorkspace(workspaceId)));
}

/**
 * Ask the server to check a payment with Chapa; it grants the plan when Chapa confirms.
 * Safe to repeat (the return page polls it while the payment is pending).
 */
export async function verifyPayment(workspaceId: string, paymentId: string): Promise<Payment> {
  return unwrap(
    api.POST('/api/v1/billing/payments/{payment_id}/verify', {
      ...inWorkspace(workspaceId),
      params: { path: { payment_id: paymentId } },
    }),
  );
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
