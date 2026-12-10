import { afterEach, describe, expect, it } from 'vitest';

import { createRoute, shortcutKind } from '@/features/create/createNew';

function press(key: string, target: Element = document.body, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, ...init });
  Object.defineProperty(event, 'target', { value: target });
  return event;
}

describe('shortcutKind', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('maps L to a link, Q to a QR code and P to a page, in either case', () => {
    expect(shortcutKind(press('l'))).toBe('link');
    expect(shortcutKind(press('Q'))).toBe('qr');
    expect(shortcutKind(press('p'))).toBe('page');
    expect(shortcutKind(press('x'))).toBeNull();
  });

  it('ignores presses while typing or with a modifier', () => {
    const input = document.createElement('input');
    document.body.append(input);
    expect(shortcutKind(press('l', input))).toBeNull();
    expect(shortcutKind(press('l', document.body, { ctrlKey: true }))).toBeNull();
    expect(shortcutKind(press('q', document.body, { metaKey: true }))).toBeNull();
  });

  it('ignores presses while a dialog is open', () => {
    const dialog = document.createElement('div');
    dialog.className = 'q-dialog';
    document.body.append(dialog);
    expect(shortcutKind(press('l'))).toBeNull();
  });
});

describe('createRoute', () => {
  it('opens the matching create page', () => {
    expect(createRoute('link')).toEqual({ name: 'link-create' });
    expect(createRoute('qr')).toEqual({ name: 'qr-create' });
    expect(createRoute('page')).toEqual({ name: 'pages-templates' });
  });
});
