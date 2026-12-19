/** What to tell someone who hit a plan limit or a locked feature (pure, unit-tested). */
import { ApiError } from '@/api/errors';
import type { Entitlements, Plan } from '@/api/types';

import { etbMinor } from './format';

/** The server's answers for "your plan does not allow this" (HTTP 403). */
const PLAN_CODES = new Set(['limit_reached', 'capability_missing']);

export function isPlanLimit(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status === 403 && PLAN_CODES.has(err.code);
}

/** The limit or capability key an error is about (`links.per_month`, `api_keys`), when the server named it. */
export function limitKey(err: ApiError): string | null {
  const body = err.body as { detail?: Record<string, unknown> } | undefined;
  const d = body?.detail;
  if (!d || typeof d !== 'object') return null;
  for (const k of ['key', 'capability', 'limit']) {
    if (typeof d[k] === 'string') return d[k];
  }
  return null;
}

interface Feature {
  /** Title of the prompt. */
  title: string;
  /** "3,000 new links a month" for a count, `null` for a yes/no feature. */
  offer: ((n: number | null) => string) | null;
}

const count = (n: number | null, unit: string) =>
  n == null ? `Unlimited ${unit}` : `${n.toLocaleString('en')} ${unit}`;

const FEATURES: Record<string, Feature> = {
  'links.per_month': {
    title: "You've used this month's short links",
    offer: (n) => count(n, 'new links a month'),
  },
  'qr.dynamic.max': {
    title: "You've reached your dynamic QR code limit",
    offer: (n) => count(n, 'dynamic QR codes'),
  },
  'pages.max': { title: "You've reached your Pages limit", offer: (n) => count(n, 'Pages') },
  'members.max': {
    title: "Your workspace's team is full",
    offer: (n) => count(n, 'team members'),
  },
  'analytics.history_days': {
    title: 'Older analytics need a bigger plan',
    offer: (n) => count(n, 'days of analytics history'),
  },
  'export.csv': { title: 'CSV export is on paid plans', offer: null },
  'export.xlsx': { title: 'Excel export is on paid plans', offer: null },
  api_keys: { title: 'API keys are on paid plans', offer: null },
  'qr.logo': { title: 'Logos in QR codes are on paid plans', offer: null },
  'pages.custom_branding': { title: 'Custom branding is on paid plans', offer: null },
  'names.premium': { title: 'This name is premium', offer: null },
  'links.bulk': { title: 'Importing links is on paid plans', offer: null },
  'links.mobile_destinations': {
    title: 'iPhone and Android destinations are on paid plans',
    offer: null,
  },
  'links.forward_query': { title: 'Passing parameters is on paid plans', offer: null },
  'links.custom_params': { title: 'Custom parameters are on paid plans', offer: null },
  'links.utm_templates': { title: 'UTM templates are on paid plans', offer: null },
  'pages.analytics': { title: 'Page analytics are on paid plans', offer: null },
  'campaigns.max': {
    title: "You've reached your campaigns limit",
    offer: (n) => count(n, 'campaigns'),
  },
  'qr.gs1': { title: 'Product QR codes are on paid plans', offer: null },
};

export function promptTitle(key: string | null): string {
  return (key && FEATURES[key]?.title) || "This isn't in your plan";
}

export interface Offer {
  plan: Plan;
  /** "3,000 new links a month", or `null` for a yes/no feature. */
  text: string | null;
  /** The plan's monthly birr price in santim, if it has one. */
  monthly: number | null;
}

/**
 * The cheapest other plan, bought in birr, that gives more of `key` (a higher or no limit) or
 * has the capability; `null` when none does or the key is unknown.
 */
export function offerFor(
  plans: Plan[] | undefined,
  entitlements: Entitlements | undefined,
  key: string | null,
): Offer | null {
  if (!plans || !entitlements || !key) return null;
  const feature = FEATURES[key];
  const current = entitlements.limits[key];
  const better = (plan: Plan): boolean => {
    if (plan.code === entitlements.plan) return false;
    if (feature?.offer == null) return plan.capabilities[key] === true;
    if (!(key in plan.limits)) return false;
    const n = plan.limits[key];
    return n == null || (current != null && n > current);
  };
  const buyable = plans
    .filter((p) => (etbMinor(p, 'month') ?? 0) > 0 && better(p))
    .sort((a, b) => (etbMinor(a, 'month') ?? 0) - (etbMinor(b, 'month') ?? 0));
  const plan = buyable[0];
  if (!plan) return null;
  return {
    plan,
    text: feature?.offer ? feature.offer(plan.limits[key] ?? null) : null,
    monthly: etbMinor(plan, 'month'),
  };
}
