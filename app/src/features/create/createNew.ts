import type { RouteLocationRaw } from 'vue-router';

export type CreateKind = 'link' | 'qr' | 'page';

/** What "Create new" offers, with the one-key shortcut that opens each. */
export const CREATE_CHOICES: { kind: CreateKind; label: string; icon: string; key: string }[] = [
  { kind: 'link', label: 'Short link', icon: 'link', key: 'l' },
  { kind: 'qr', label: 'QR code', icon: 'qr_code_2', key: 'q' },
  { kind: 'page', label: 'Page', icon: 'web', key: 'p' },
];

/** Where each choice opens its create form. */
export function createRoute(kind: CreateKind): RouteLocationRaw {
  const names: Record<CreateKind, string> = {
    link: 'link-create',
    qr: 'qr-create',
    page: 'pages-templates',
  };
  return { name: names[kind] };
}

/**
 * The create kind a key press asks for, or null. Presses while typing in a
 * field, with a modifier, or while a dialog is open are ignored.
 */
export function shortcutKind(event: KeyboardEvent): CreateKind | null {
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return null;
  const target = event.target as HTMLElement | null;
  if (target?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]'))
    return null;
  if (typeof document !== 'undefined' && document.querySelector('.q-dialog')) return null;
  const key = event.key.toLowerCase();
  return CREATE_CHOICES.find((c) => c.key === key)?.kind ?? null;
}
