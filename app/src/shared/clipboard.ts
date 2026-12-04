import { copyToClipboard, Notify } from 'quasar';

/** Copy `text` and confirm with a short notification. */
export async function copyText(text: string, what = 'Copied'): Promise<void> {
  try {
    await copyToClipboard(text);
    Notify.create({ message: what, icon: 'content_copy', timeout: 1500 });
  } catch {
    Notify.create({ type: 'negative', message: 'Could not copy to the clipboard.' });
  }
}
