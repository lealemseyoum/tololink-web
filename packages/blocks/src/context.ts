import { inject, type InjectionKey } from "vue";
import type { RenderContext } from "./types";

export type RenderMode = "publish" | "preview";

export interface BlockEnv extends RenderContext {
  mode: RenderMode;
}

export const blockEnvKey: InjectionKey<BlockEnv> = Symbol("tololink-pages.blockEnv");

export function useBlockEnv(): BlockEnv {
  const env = inject(blockEnvKey);
  if (!env) throw new Error("PageView must provide the block environment");
  return env;
}

/** Thrown at publish when a button has no short link: publishing must never ship a raw destination. */
export class MissingLinkError extends Error {
  constructor(readonly key: string) {
    super(`no short link for button ${key}`);
  }
}

const SAFE_PREVIEW_URL = /^https?:\/\//i;

/**
 * The href of a button. Published pages use the short link the backend created for it
 * (clicks are then counted by cpplink). The editor preview has no short links yet and
 * falls back to the typed URL, http(s) only.
 */
export function buttonHref(env: BlockEnv, key: string, typedUrl: string): string | undefined {
  const short = env.links[key];
  if (short) return short;
  if (env.mode === "publish") throw new MissingLinkError(key);
  return SAFE_PREVIEW_URL.test(typedUrl) ? typedUrl : undefined;
}

export function assetUrl(env: BlockEnv, assetId: string | null | undefined): string | undefined {
  return assetId ? env.assets[assetId] : undefined;
}
