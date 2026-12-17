/** The "upgrade" dialog opened when the server says a plan limit or locked feature was hit. */
import { reactive } from 'vue';

import type { ApiError } from '@/api/errors';
import { quietToast } from '@/lib/dialogs';

import { limitKey } from './upgrade';

export const limitPrompt = reactive<{
  open: boolean;
  /** True once the dialog has opened: until then it is not mounted (public pages have no workspace to ask about). */
  mounted: boolean;
  key: string | null;
  message: string;
}>({
  open: false,
  mounted: false,
  key: null,
  message: '',
});

/** Open the dialog for `err`, and keep the same message from also popping up as a toast. */
export function showLimitPrompt(err: ApiError) {
  quietToast(err.message);
  limitPrompt.key = limitKey(err);
  limitPrompt.message = err.message;
  limitPrompt.mounted = true;
  limitPrompt.open = true;
}

export function closeLimitPrompt() {
  limitPrompt.open = false;
}
