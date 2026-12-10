import type { PagesContext } from "./contract";

/** "1 of 5 pages used"; "3 pages" when unlimited; "" before the context loads. */
export function usageLabel(ctx: PagesContext | null | undefined): string {
  if (!ctx) return "";
  const noun = (n: number) => (n === 1 ? "page" : "pages");
  if (ctx.limit == null) return `${ctx.used} ${noun(ctx.used)}`;
  return `${ctx.used} of ${ctx.limit} ${noun(ctx.limit)} used`;
}

/** The plan allows no more pages. */
export function atLimit(ctx: PagesContext | null | undefined): boolean {
  return !!ctx && ctx.limit != null && ctx.used >= ctx.limit;
}
