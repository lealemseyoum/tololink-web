/**
 * A tab that was open during a deploy asks for page files the server no longer has, and the click
 * would do nothing. Loading the address from the server gets the new version.
 */

// What Chrome, Firefox and Safari say when a page's code can't be loaded, and Vite for its styles.
const LOAD_FAILED =
  /dynamically imported module|importing a module script failed|unable to preload css/i;
const KEY = 'tololink.reloaded';
const PAUSE_MS = 30_000;

/** Load `path` anew if `err` is a missing page file; at most once in 30 seconds, so it can't loop. */
export function reloadWhenStale(
  err: unknown,
  path: string,
  load: (path: string) => void = (p) => window.location.assign(p),
  now = Date.now(),
): boolean {
  if (!(err instanceof Error) || !LOAD_FAILED.test(err.message)) return false;
  if (now - Number(sessionStorage.getItem(KEY) ?? 0) < PAUSE_MS) return false;
  sessionStorage.setItem(KEY, String(now));
  load(path);
  return true;
}
