import { useQuasar } from "quasar";
import { usePages } from "./config";

export type NotifyKind = "positive" | "negative" | "warning" | "info";

/** Shows a message through the host's `notify` hook, or Quasar's Notify plugin by default. */
export function useNotify(): (message: string, kind: NotifyKind, caption?: string) => void {
  const { host } = usePages();
  const $q = useQuasar();
  return (message, kind, caption) => {
    if (host.notify) host.notify(caption ? `${message}: ${caption}` : message, kind);
    else $q.notify({ message, type: kind, ...(caption ? { caption } : {}), ...(kind === "negative" ? { timeout: 0, actions: [{ label: "Dismiss", color: "white" }] } : {}) });
  };
}

/** The message of whatever a host call rejected with. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
