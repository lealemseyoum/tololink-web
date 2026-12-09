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

/** Thrown when the host asked for every link to be replaced (requireLinks) and one wasn't. */
export class MissingLinkError extends Error {
  constructor(readonly key: string) {
    super(`no link provided for ${key}`);
  }
}

const WEB_URL = /^https?:\/\//i;

/**
 * The href of an outbound link: the host's replacement for `key` when there is one (a short
 * link, say), otherwise the original URL, which core's validate() has already restricted to
 * http(s). With requireLinks, a missing replacement fails the publish.
 */
export function linkHref(env: BlockEnv, key: string, url: string): string | undefined {
  const replaced = env.links[key];
  if (replaced) return replaced;
  if (env.requireLinks && env.mode === "publish") throw new MissingLinkError(key);
  return WEB_URL.test(url) ? url : undefined;
}

export function assetUrl(env: BlockEnv, assetId: string | null | undefined): string | undefined {
  return assetId ? env.assets[assetId] : undefined;
}

/** "+251 911 234567" -> "tel:+251911234567" */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}
