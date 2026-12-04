/**
 * Where to go after signing in: only paths inside this app (never another
 * origin, so `?redirect=` cannot be used as an open redirect).
 */
export function safeRedirect(value: unknown, fallback = '/'): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}
