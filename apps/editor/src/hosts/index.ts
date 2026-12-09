import type { EditorHost } from "../host";
import { createLocalStore } from "./local";

/** The page store the app uses. Swap this module to keep pages somewhere other than the browser. */
export const localStore = createLocalStore();

export function hostFor(pageId: string): EditorHost {
  return localStore.host(pageId);
}
