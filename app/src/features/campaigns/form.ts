/** The campaign form: values, checks and request bodies (pure, unit-tested). */
import type { Campaign, CampaignIn, CampaignPatch } from '@/api/types';

export const MAX_NAME = 255;
export const MAX_DESCRIPTION = 2000;

export interface CampaignForm {
  name: string;
  description: string;
  /** `YYYY-MM-DD` or empty. */
  startsOn: string;
  endsOn: string;
}

export const emptyCampaignForm = (): CampaignForm => ({
  name: '',
  description: '',
  startsOn: '',
  endsOn: '',
});

export function formFromCampaign(c: Campaign): CampaignForm {
  return {
    name: c.name,
    description: c.description ?? '',
    startsOn: c.starts_on ?? '',
    endsOn: c.ends_on ?? '',
  };
}

/** The first problem with the form, or `null`. */
export function campaignFormError(f: CampaignForm): string | null {
  const name = f.name.trim();
  if (!name) return 'Give the campaign a name.';
  if (name.length > MAX_NAME) return `Use at most ${MAX_NAME} characters for the name.`;
  if (f.description.length > MAX_DESCRIPTION)
    return `Use at most ${MAX_DESCRIPTION} characters for the description.`;
  if (f.startsOn && f.endsOn && f.endsOn < f.startsOn) return 'The end date is before the start.';
  return null;
}

export function toCampaignBody(f: CampaignForm): CampaignIn {
  return {
    name: f.name.trim(),
    description: f.description.trim() || null,
    starts_on: f.startsOn || null,
    ends_on: f.endsOn || null,
  };
}

/** Only the fields that changed (`null` clears a field). */
export function toCampaignPatch(before: Campaign, f: CampaignForm): CampaignPatch {
  const next = toCampaignBody(f);
  const patch: CampaignPatch = {};
  if (next.name !== before.name) patch.name = next.name;
  if ((next.description ?? null) !== (before.description ?? null))
    patch.description = next.description ?? null;
  if ((next.starts_on ?? null) !== (before.starts_on ?? null))
    patch.starts_on = next.starts_on ?? null;
  if ((next.ends_on ?? null) !== (before.ends_on ?? null)) patch.ends_on = next.ends_on ?? null;
  return patch;
}

/** Where the campaign stands on `today` (`YYYY-MM-DD`, local). */
export type CampaignStatus = 'scheduled' | 'active' | 'ended';

export function campaignStatus(c: Campaign, today: string): CampaignStatus {
  if (c.starts_on && today < c.starts_on) return 'scheduled';
  if (c.ends_on && today > c.ends_on) return 'ended';
  return 'active';
}

export const STATUS_LABELS: Record<CampaignStatus, string> = {
  scheduled: 'Scheduled',
  active: 'Active',
  ended: 'Ended',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `2027-09-20` → `20 Sep 2027`; the range of a campaign's dates for a list. */
export function dateRange(c: Campaign): string {
  const day = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number);
    return `${dd} ${MONTHS[(m ?? 1) - 1]} ${y}`;
  };
  if (c.starts_on && c.ends_on) return `${day(c.starts_on)} to ${day(c.ends_on)}`;
  if (c.starts_on) return `From ${day(c.starts_on)}`;
  if (c.ends_on) return `Until ${day(c.ends_on)}`;
  return 'No dates';
}

/** Local `YYYY-MM-DD` of `now`. */
export function localToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** The campaign's pages part of its report (`sections.pages`, `meta.pages`). */
export interface CampaignPageRow {
  value: string;
  title: string;
  url: string;
  published: boolean;
  views: number;
  unique_visitors: number;
  clicks: number;
}

export interface CampaignPageTotals {
  count: number;
  views: number;
  unique_visitors: number;
  clicks: number;
  ctr: number | null;
}

export function pageRows(report: { sections?: Record<string, unknown[]> } | undefined) {
  return (report?.sections?.pages as CampaignPageRow[] | undefined) ?? [];
}

export function pageTotals(report: { meta?: Record<string, unknown> } | undefined) {
  return (report?.meta?.pages as CampaignPageTotals | undefined) ?? null;
}
