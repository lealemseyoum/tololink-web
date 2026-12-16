import { toast } from 'vue-sonner';

/** Copy `text` and confirm with a short notification. */
export async function copyText(text: string, what = 'Copied'): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast(what, { duration: 1500 });
  } catch {
    toast.error('Could not copy to the clipboard.');
  }
}
