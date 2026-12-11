import { useQuasar } from "quasar";
import { usePages } from "./config";

export type NotifyKind = "positive" | "negative" | "warning" | "info";

/**
 * Shows a message through the host's `notify` hook, or Quasar's Notify plugin by default.
 * `link` (Quasar only) adds an "Open" action that opens it in a new tab.
 */
export function useNotify(): (message: string, kind: NotifyKind, caption?: string, link?: string) => void {
  const { host } = usePages();
  const $q = useQuasar();
  return (message, kind, caption, link) => {
    if (host.notify) return host.notify(caption ? `${message}: ${caption}` : message, kind);
    const actions = [
      ...(link ? [{ label: "Open", color: "white", noCaps: true, handler: () => void window.open(link, "_blank", "noopener") }] : []),
      ...(kind === "negative" ? [{ label: "Dismiss", color: "white" }] : []),
    ];
    $q.notify({ message, type: kind, ...(caption ? { caption } : {}), ...(actions.length ? { actions } : {}), ...(kind === "negative" ? { timeout: 0 } : link ? { timeout: 8000 } : {}) });
  };
}

/** The message of whatever a host call rejected with. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
