/** Small display helpers of campaign screens (pure, unit-tested). */
import type { CampaignStatus } from './form';

/** Badge classes of each campaign status. */
export const STATUS_CLASSES: Record<CampaignStatus, string> = {
  scheduled: 'border-transparent bg-slate-500 text-white',
  active: 'border-transparent bg-success text-white',
  ended: 'border-transparent bg-muted-foreground/70 text-white',
};

/** `1 link`, `3 links`. */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** `12.5%`, or a dash without views. */
export function formatCtr(ctr: number | null | undefined): string {
  return ctr == null ? '–' : `${ctr}%`;
}
