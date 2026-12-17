/**
 * Imperative notifications and confirm/prompt dialogs:
 * `notify()` and `confirmDialog()` (sonner renders the toasts, `AppDialogHost` the dialogs).
 */
import { reactive } from 'vue';
import { toast } from 'vue-sonner';

export interface NotifyOptions {
  type?: 'positive' | 'negative' | 'warning' | 'info';
  message: string;
  timeout?: number;
}

const quiet = new Map<string, number>();

/** Don't toast this exact error message for a moment: a dialog already says it (a plan limit). */
export function quietToast(message: string, ms = 3000) {
  quiet.set(message, Date.now() + ms);
}

/** Show a toast. Returns `update`, to change the same toast later (a long export, say). */
export function notify(opts: NotifyOptions | string) {
  const o = typeof opts === 'string' ? { message: opts } : opts;
  if (o.type === 'negative' && (quiet.get(o.message) ?? 0) > Date.now()) {
    return () => undefined;
  }
  const config = { duration: o.timeout === 0 ? Infinity : o.timeout };
  const id =
    o.type === 'negative'
      ? toast.error(o.message, config)
      : o.type === 'positive'
        ? toast.success(o.message, config)
        : o.type === 'warning'
          ? toast.warning(o.message, config)
          : toast(o.message, config);
  return (next: Partial<NotifyOptions> & { loading?: boolean }) => {
    toast.success(next.message ?? o.message, {
      id,
      duration: next.timeout === 0 ? Infinity : (next.timeout ?? 2000),
    });
  };
}

/** A toast with a spinner that stays until `update` is called. */
export function notifyProgress(message: string) {
  const id = toast.loading(message, { duration: Infinity });
  return {
    done: (text: string) => toast.success(text, { id, duration: 2000 }),
    fail: (text: string) => toast.error(text, { id, duration: 4000 }),
    dismiss: () => toast.dismiss(id),
  };
}

export interface DialogOptions {
  title: string;
  message?: string;
  /** Show a text field; `onOk` receives its value. */
  prompt?: { model?: string; type?: string; isValid?: (v: string) => boolean; label?: string };
  ok?: { label?: string; destructive?: boolean };
  persistent?: boolean;
}

export interface DialogState extends DialogOptions {
  id: number;
  value: string;
  resolve: (ok: boolean) => void;
}

/** The dialog on screen (one at a time). Read by `AppDialogHost`. */
export const dialogState = reactive<{ current: DialogState | null }>({ current: null });

let nextId = 1;

/**
 * Ask the user. `confirmDialog({...}).onOk(cb)` takes a callback with `.onOk(cb)`; it is also
 * awaitable: `if (await confirmDialog({...}))`.
 */
export function confirmDialog(opts: DialogOptions) {
  const outcome = new Promise<{ ok: boolean; value: string }>((resolve) => {
    dialogState.current = {
      ...opts,
      id: nextId++,
      value: opts.prompt?.model ?? '',
      resolve: (ok) => {
        const value = dialogState.current?.value ?? '';
        dialogState.current = null;
        resolve({ ok, value });
      },
    };
  });
  const chain = {
    onOk(cb: (value: string) => void) {
      void outcome.then((r) => {
        if (r.ok) cb(r.value);
      });
      return chain;
    },
    then: (res: (ok: boolean) => void) => outcome.then((r) => res(r.ok)),
  };
  return chain;
}
