/** authkit's sign-in, registration and identity endpoints (mounted at `/api/v1/auth`). */
import { api, unwrap } from '@/api/client';
import { ApiError } from '@/api/errors';
import type { Me, RegisterBody, SignInBody } from '@/api/types';

/** The signed-in user, or `null` when nobody is signed in. */
export async function fetchMe(): Promise<Me | null> {
  try {
    return await unwrap(api.GET('/api/v1/auth/me'));
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}

export type SignInResult = { status: 'signed-in' } | { status: 'second-factor-required' };

export async function signIn(body: SignInBody): Promise<SignInResult> {
  const data = (await unwrap(api.POST('/api/v1/auth/sign-in', { body }))) as
    Record<string, unknown> | undefined;
  // authkit answers {"mfa_required": true, ...} when the account has a second factor.
  if (data && data.mfa_required === true) return { status: 'second-factor-required' };
  return { status: 'signed-in' };
}

/** Create an account. authkit always answers 202 (also for known addresses) and emails the owner. */
export async function register(body: RegisterBody): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/register', { body }));
}

export async function signOut(): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/sign-out'));
}

/** Second sign-in step: an authenticator code or a recovery code. */
export async function verifySecondFactor(code: string): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/mfa/verify', { body: { code } }));
}

/** Email a password-reset link (only when the server sends email; see `/instance`). */
export async function forgotPassword(email: string): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/password/forgot', { body: { email } }));
}

/** Set a new password with the token from the emailed link. */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  await unwrap(
    api.POST('/api/v1/auth/password/reset', { body: { token, new_password: newPassword } }),
  );
}

/** Confirm the address with the token from the emailed link (only a POST uses it up, so mail scanners can't). */
export async function verifyEmail(token: string): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/verify-email', { body: { token } }));
}

/** Email a new verification link. Always accepted, whether or not the address has an account. */
export async function resendVerification(email: string): Promise<void> {
  await unwrap(api.POST('/api/v1/auth/verify-email/resend', { body: { email } }));
}
