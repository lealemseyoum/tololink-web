/** Plans, what the current workspace's plan allows, and paying for a plan in birr (authkit's billing and Chapa, ADR 0014). */
import { api, inWorkspace, unwrap } from '@/api/client';
import type {
  BillingCheckout,
  Entitlements,
  Invoice,
  PaymentMethod,
  PaymentState,
  Plan,
  Subscription,
  Usage,
} from '@/api/types';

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

/** What the workspace is subscribed to (`null`: nothing, it is on the default plan). */
export async function fetchSubscription(workspaceId: string): Promise<Subscription | null> {
  return unwrap(api.GET('/api/v1/auth/billing/subscription', inWorkspace(workspaceId)));
}

export async function subscribe(
  workspaceId: string,
  plan: string,
  interval: 'month' | 'year',
): Promise<Subscription> {
  return unwrap(
    api.POST('/api/v1/auth/billing/subscription', {
      ...inWorkspace(workspaceId),
      body: { plan, currency: 'ETB', interval },
    }),
  );
}

/** Switch a subscription that is still waiting for its first payment to another plan. */
export async function changePlan(workspaceId: string, plan: string): Promise<Subscription> {
  return unwrap(
    api.POST('/api/v1/auth/billing/subscription/plan', {
      ...inWorkspace(workspaceId),
      body: { plan },
    }),
  );
}

/** End a subscription at once (only used for one that was never paid). */
export async function cancelNow(workspaceId: string): Promise<Subscription> {
  return unwrap(
    api.POST('/api/v1/auth/billing/subscription/cancel', {
      ...inWorkspace(workspaceId),
      body: { immediately: true },
    }),
  );
}

/** Pay the subscription's open invoice with Chapa; the answer says where to send the browser. */
export async function startPayment(
  workspaceId: string,
  returnUrl: string,
): Promise<BillingCheckout> {
  return unwrap(
    api.POST('/api/v1/auth/billing/checkout', {
      ...inWorkspace(workspaceId),
      body: { method: 'chapa', return_url: returnUrl },
    }),
  );
}

/** The workspace's invoices, newest first. */
export async function fetchInvoices(workspaceId: string): Promise<Invoice[]> {
  return unwrap(api.GET('/api/v1/auth/billing/invoices', inWorkspace(workspaceId)));
}

/** The ways to pay in birr; empty when the server has no payment provider configured. */
export async function fetchPaymentMethods(): Promise<PaymentMethod[]> {
  return unwrap(
    api.GET('/api/v1/auth/payments/methods', { params: { query: { currency: 'ETB' } } }),
  );
}

/**
 * Ask the server to check a payment with Chapa; it activates the plan when Chapa confirms.
 * Safe to repeat (the return page polls it while the payment is pending).
 */
export async function refreshPayment(
  workspaceId: string,
  paymentId: string,
): Promise<PaymentState> {
  return unwrap(
    api.POST('/api/v1/auth/payments/{payment_id}/refresh', {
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
  'campaigns.max': 'Campaigns',
};

/** Human labels for the backend's capability keys. */
export const CAPABILITY_LABELS: Record<string, string> = {
  'export.xlsx': 'Excel export',
  'export.csv': 'CSV export',
  api_keys: 'API keys',
  'qr.logo': 'Logos on QR codes',
  'pages.custom_branding': 'Pages without "Made with ToloLink"',
  'names.premium': 'Premium back-halves and page addresses',
  'links.bulk': 'Links from a CSV file',
  'links.mobile_destinations': 'iPhone and Android destinations',
  'links.forward_query': 'Pass parameters to the destination',
  'links.custom_params': 'Custom parameters',
  'links.utm_templates': 'UTM templates',
  'pages.analytics': 'Page analytics',
  'qr.gs1': 'Product (GS1) QR codes',
};
