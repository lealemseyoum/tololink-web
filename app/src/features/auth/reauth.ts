/**
 * Confirming the password before sensitive account changes.
 *
 * authkit answers 401 `step_up_required` when a change (password, two-step
 * verification, API keys) needs a sign-in from the last few minutes.
 * {@link withReauth} catches that, asks for the password (and second factor)
 * through {@link ReauthDialog}, then retries the call once.
 */
import { reactive } from 'vue';

import { ApiError } from '@/api/errors';

export const reauthState = reactive({
  open: false,
  resolve: null as ((confirmed: boolean) => void) | null,
});

/** Open the dialog; resolves `true` once the user has signed in again, `false` if they cancel. */
export function requestReauth(): Promise<boolean> {
  reauthState.resolve?.(false);
  return new Promise((resolve) => {
    reauthState.resolve = resolve;
    reauthState.open = true;
  });
}

/** Settle the pending request (called by the dialog). */
export function finishReauth(confirmed: boolean): void {
  const resolve = reauthState.resolve;
  reauthState.resolve = null;
  reauthState.open = false;
  resolve?.(confirmed);
}

export function isStepUp(err: unknown): boolean {
  return err instanceof ApiError && err.code === 'step_up_required';
}

/** Run `call`; on `step_up_required`, confirm the password and run it once more. */
export async function withReauth<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (err) {
    if (!isStepUp(err) || !(await requestReauth())) throw err;
    return call();
  }
}
