/** Helpers of the Pages screens (pure, unit-tested). */
import type { PagesContext, PageState } from './contract';

/** "1 of 5 pages used", "3 pages" when unlimited. */
export function usageLabel(ctx: PagesContext | undefined): string {
  if (!ctx) return '';
  const noun = (n: number) => (n === 1 ? 'page' : 'pages');
  if (ctx.limit == null) return `${ctx.used} ${noun(ctx.used)}`;
  return `${ctx.used} of ${ctx.limit} ${noun(ctx.limit)} used`;
}

/** Whether the plan allows another page. */
export function canCreatePage(ctx: PagesContext | undefined): boolean {
  return !!ctx && ctx.can_edit && (ctx.limit == null || ctx.used < ctx.limit);
}

export const STATE_LABELS: Record<PageState, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'grey-7' },
  published: { label: 'Published', color: 'positive' },
  changed: { label: 'Unpublished changes', color: 'warning' },
};
