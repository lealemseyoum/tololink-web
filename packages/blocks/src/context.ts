import { inject, type InjectionKey } from "vue";
import type { RenderContext } from "./types";

export type RenderMode = "publish" | "preview";

export interface BlockEnv extends RenderContext {
  mode: RenderMode;
  /** Maximum width of the page column in px, for `sizes` on images. */
  pageWidth: number;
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

export function assetUrl(env: Pick<BlockEnv, "assets">, assetId: string | null | undefined): string | undefined {
  const ref = assetId ? env.assets[assetId] : undefined;
  return typeof ref === "string" ? ref : ref?.url;
}

export interface ImageAttrs {
  src: string;
  srcset?: string;
  sizes?: string;
  width?: number;
  height?: number;
}

/**
 * <img> attributes for an asset. `displayWidth` is the widest the image is shown, in CSS px:
 * with resized copies, the browser picks the smallest one that is sharp enough.
 */
export function imageAttrs(env: BlockEnv, assetId: string | null | undefined, displayWidth: number): ImageAttrs | undefined {
  const ref = assetId ? env.assets[assetId] : undefined;
  if (!ref) return undefined;
  if (typeof ref === "string") return { src: ref };
  const attrs: ImageAttrs = { src: ref.url };
  if (ref.width && ref.height) {
    attrs.width = ref.width;
    attrs.height = ref.height;
  }
  const candidates = [...(ref.variants ?? []), ...(ref.width ? [{ url: ref.url, width: ref.width }] : [])].sort((a, b) => a.width - b.width);
  if (candidates.length > 1) {
    attrs.srcset = candidates.map((c) => `${c.url} ${c.width}w`).join(", ");
    attrs.sizes = `(min-width: ${displayWidth}px) ${displayWidth}px, 100vw`;
  }
  return attrs;
}

/** "+251 911 234567" -> "tel:+251911234567" */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^0-9+]/g, "")}`;
}
