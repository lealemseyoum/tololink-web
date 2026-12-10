import type { PageState } from "./contract";

/** draft: never published; published: live and unchanged; changed: unpublished changes. */
export function publishState(document: unknown, published: unknown): PageState {
  if (published === null || published === undefined) return "draft";
  return canonical(document) === canonical(published) ? "published" : "changed";
}

/** JSON with object keys sorted, so the same content compares equal whatever order edits left. */
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : v,
  );
}
