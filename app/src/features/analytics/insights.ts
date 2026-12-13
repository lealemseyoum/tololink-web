/** "Last week's insights": plain-language cards from the last 7 days (pure, unit-tested). */
import type { Report } from '@/api/types';
import { displayUrl } from '@/shared/format';

import { formatCount, rows, trend } from './rows';

export interface Insight {
  key: 'top-link' | 'change' | 'busiest-hour' | 'channel';
  icon: string;
  title: string;
  /** One sentence, or '' when there is nothing to say yet. */
  text: string;
}

/** `14` → `2 PM`; `0` → `12 AM`. */
export function hourLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** The local hour of a bucket start (`2026-12-03T14:00:00+03:00` → 14), or null. */
function hourOf(start: string): number | null {
  const m = /T(\d{2}):/.exec(start);
  return m ? Number(m[1]) : null;
}

/** Hour of the day with the most engagements in an hourly trend, or null without any. */
export function busiestHour(report: Report | undefined): number | null {
  const byHour = new Array<number>(24).fill(0);
  for (const p of trend(report)) {
    const h = hourOf(p.start);
    if (h != null) byHour[h]! += p.total;
  }
  const max = Math.max(...byHour);
  return max > 0 ? byHour.indexOf(max) : null;
}

const plural = (n: number, one: string) => `${formatCount(n)} ${one}${n === 1 ? '' : 's'}`;

/**
 * Cards from the 7-day overview (totals and change) and the 7-day hourly traffic report
 * (top links, referrers, hourly trend).
 */
export function weekInsights(overview: Report | undefined, traffic: Report | undefined): Insight[] {
  const top = rows(traffic, 'links')[0];
  const topName = top ? top.title || (top.short_url ? displayUrl(top.short_url) : '') : '';
  const topText =
    top && top.total > 0 && !top.deleted && topName
      ? `${topName} had ${plural(top.total, 'engagement')}.`
      : '';

  let changeText = '';
  if (overview) {
    const total = overview.totals.total;
    const pct = overview.change?.total;
    if (pct == null || Number.isNaN(pct)) {
      changeText = total > 0 ? `${plural(total, 'engagement')} this week.` : '';
    } else if (Math.round(pct) === 0) {
      changeText = `${plural(total, 'engagement')}, about the same as the week before.`;
    } else {
      const dir = pct > 0 ? 'up' : 'down';
      changeText = `${plural(total, 'engagement')}, ${dir} ${Math.abs(Math.round(pct))}% on the week before.`;
    }
  }

  const hour = busiestHour(traffic);
  const hourText =
    hour == null
      ? ''
      : `Most people engaged between ${hourLabel(hour)} and ${hourLabel((hour + 1) % 24)}.`;

  const referrer = rows(traffic, 'referrers').find((r) => r.total > 0);
  const channelText = referrer
    ? referrer.value == null
      ? 'Most engagements came from QR scans, direct visits or apps that hide their source.'
      : `Most engagements came from ${String(referrer.value)}.`
    : '';

  return [
    { key: 'top-link', icon: 'emoji_events', title: 'Top link', text: topText },
    { key: 'change', icon: 'trending_up', title: 'Engagements', text: changeText },
    { key: 'busiest-hour', icon: 'schedule', title: 'Busiest hour', text: hourText },
    { key: 'channel', icon: 'share', title: 'Top source', text: channelText },
  ];
}
