import { toast } from "vue-sonner";
import { usePages } from "./config";

export type NotifyKind = "positive" | "negative" | "warning" | "info";

/**
 * Shows a message through the host's `notify` hook, or a vue-sonner toast by default (the host
 * mounts the `<Toaster />`). `link` adds an "Open" action that opens it in a new tab.
 */
export function useNotify(): (message: string, kind: NotifyKind, caption?: string, link?: string) => void {
  const { host } = usePages();
  return (message, kind, caption, link) => {
    if (host.notify) return host.notify(caption ? `${message}: ${caption}` : message, kind);
    const options = {
      ...(caption ? { description: caption } : {}),
      ...(link ? { action: { label: "Open", onClick: () => void window.open(link, "_blank", "noopener") } } : {}),
      ...(kind === "negative" ? { duration: Infinity, closeButton: true } : link ? { duration: 8000 } : {}),
    };
    if (kind === "positive") toast.success(message, options);
    else if (kind === "negative") toast.error(message, options);
    else if (kind === "warning") toast.warning(message, options);
    else toast(message, options);
  };
}

/** The message of whatever a host call rejected with. */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
