import { isHttpUrl } from "@tololink-pages/core";
import { inject, type InjectionKey } from "vue";
import type { RenderContext } from "./types";

export type RenderMode = "publish" | "preview";

export type HeadingLevel = 1 | 2 | 3;

export interface BlockEnv extends RenderContext {
  mode: RenderMode;
  /** Maximum width of the page column in px, for `sizes` on images. */
  pageWidth: number;
  /** Heading level each block's own title uses, keyed by block id (see headingLevels). */
  headingLevels: Record<string, HeadingLevel>;
  /** The block whose (first) image is likely the largest thing on screen at load (see priorityImageBlock). */
  priorityImage?: string | null;
}

/** Blocks that show images in the page column. A profile avatar is small and always eager. */
const IMAGE_BLOCKS = new Set(["hero", "image", "product_service", "gallery"]);

/**
 * The block whose first image loads eagerly with high priority (the likely Largest Contentful
 * Paint): the first image block, if it is among the first three blocks. Every other image is
 * lazy, so phones only fetch what scrolls into view.
 */
export function priorityImageBlock(blocks: readonly { id: string; type: string }[]): string | null {
  const index = blocks.findIndex((b) => IMAGE_BLOCKS.has(b.type));
  return index >= 0 && index < 3 ? blocks[index]!.id : null;
}

/** loading and fetchpriority for an image: `first` is whether it is the block's first image. */
export function imageLoading(env: BlockEnv, blockId: string, first = true): { loading: "eager" | "lazy"; fetchpriority?: "high" } {
  return env.priorityImage === blockId && first ? { loading: "eager", fetchpriority: "high" } : { loading: "lazy" };
}

/** The heading level a block's title (or its cards' titles) should use. */
export function headingLevel(env: BlockEnv, blockId: string, fallback: HeadingLevel = 2): HeadingLevel {
  return env.headingLevels[blockId] ?? fallback;
}

/**
 * One h1 per page and no skipped levels. The first profile or hero is the page's h1; a later
 * one is an h2. Card titles (products, highlights) are h3 under an earlier section heading,
 * otherwise h2. A heading block keeps the level its author chose.
 */
export function headingLevels(blocks: readonly { id: string; type: string; props: Record<string, unknown> }[]): Record<string, HeadingLevel> {
  const levels: Record<string, HeadingLevel> = {};
  let hasH1 = false;
  let hasSection = false;
  for (const block of blocks) {
    switch (block.type) {
      case "profile":
      case "hero":
        levels[block.id] = hasH1 ? 2 : 1;
        hasH1 = true;
        break;
      case "heading":
        hasSection = true;
        break;
      case "location":
        if (block.props["title"]) hasSection = true;
        break;
      case "product_service":
      case "features":
        levels[block.id] = hasSection ? 3 : 2;
        break;
    }
  }
  return levels;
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

/**
 * The href of an outbound link: the host's replacement for `key` when there is one (a short
 * link, say), otherwise the original URL, which core's validate() has already restricted to
 * http(s). With requireLinks, a missing replacement fails the publish. Both are checked
 * again here, so nothing but an http(s) URL ever becomes an href.
 */
export function linkHref(env: BlockEnv, key: string, url: string): string | undefined {
  const replaced = env.links[key];
  if (isHttpUrl(replaced)) return replaced;
  if (env.requireLinks && env.mode === "publish") throw new MissingLinkError(key);
  return isHttpUrl(url) ? url : undefined;
}

/** The asset's URL, only when it is http(s). */
export function assetUrl(env: Pick<BlockEnv, "assets"> & { mode?: RenderMode }, assetId: string | null | undefined): string | undefined {
  const ref = assetId ? env.assets[assetId] : undefined;
  const url = typeof ref === "string" ? ref : ref?.url;
  if (isHttpUrl(url)) return url;
  // The editor's own sample pictures are embedded in the editor, so previews (never published pages) accept them.
  return env.mode === "preview" && typeof url === "string" && /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(url) ? url : undefined;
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
  const src = assetUrl(env, assetId);
  if (!ref || !src) return undefined;
  if (typeof ref === "string") return { src };
  const attrs: ImageAttrs = { src };
  if (ref.width && ref.height) {
    attrs.width = ref.width;
    attrs.height = ref.height;
  }
  const candidates = [...(ref.variants ?? []).filter((v) => isHttpUrl(v.url)), ...(ref.width ? [{ url: src, width: ref.width }] : [])].sort((a, b) => a.width - b.width);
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
