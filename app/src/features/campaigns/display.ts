/** Small display helpers of campaign screens (pure, unit-tested). */
import type { CampaignStatus } from './form';

export const STATUS_COLORS: Record<CampaignStatus, string> = {
  scheduled: 'blue-grey-6',
  active: 'positive',
  ended: 'grey-6',
};

/** `1 link`, `3 links`. */
export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** `12.5%`, or a dash without views. */
export function formatCtr(ctr: number | null | undefined): string {
  return ctr == null ? '–' : `${ctr}%`;
}
