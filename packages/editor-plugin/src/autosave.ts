import { ref } from "vue";

export type SaveState = "saved" | "pending" | "saving" | "error";

/**
 * Saves a value a moment after the last change, one save at a time. A change made while a save
 * is running is saved right after it. A failed save keeps the change and waits for retry()
 * (or the next change); nothing is lost.
 */
export function createAutosave<T>(save: (value: T) => Promise<void>, options: { delay?: number; onSaved?: (value: T) => void } = {}) {
  const delay = options.delay ?? 1500;
  const state = ref<SaveState>("saved");
  const error = ref<string | null>(null);
  const lastSavedAt = ref<Date | null>(null);
  let latest: { value: T } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> | null = null;

  async function run(): Promise<void> {
    if (timer) clearTimeout(timer);
    timer = null;
    while (running) await running;
    if (!latest) return;
    const { value } = latest;
    latest = null;
    state.value = "saving";
    running = save(value).then(
      () => {
        error.value = null;
        lastSavedAt.value = new Date();
        options.onSaved?.(value);
        state.value = latest ? "pending" : "saved";
      },
      (err: unknown) => {
        // Keep the value unless a newer change already replaced it.
        latest ??= { value };
        error.value = err instanceof Error ? err.message : String(err);
        state.value = "error";
      },
    );
    await running;
    running = null;
    if (latest && (state.value as SaveState) === "pending") await run();
  }

  return {
    state,
    error,
    lastSavedAt,
    /** Call on every change. */
    schedule(value: T): void {
      latest = { value };
      if (state.value !== "saving") state.value = "pending";
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void run(), delay);
    },
    /** Save now (Ctrl+S, leaving the page, before publishing). */
    flush: () => run(),
    retry: () => run(),
    dispose(): void {
      if (timer) clearTimeout(timer);
    },
  };
}
