import { z } from "zod";

/** Stable ids for blocks and repeatable items, unique within a page. */
export const Id = z.string().regex(/^[a-z][a-z0-9_]{1,39}$/, "lowercase letters, digits and _; starts with a letter");

const SAFE_PROTOCOLS = new Set(["http:", "https:"]);

/**
 * True for an absolute http(s) URL. Everything a page puts in href or src goes through this
 * (or WebUrl), so javascript:, data:, vbscript: and relative tricks never reach a page.
 */
export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    return SAFE_PROTOCOLS.has(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** A URL the host gives at publish time (short links, image URLs, beacon): absolute http(s). */
export const HttpUrl = z.string().trim().max(2048).refine(isHttpUrl, "must be an http(s) address");

/** Outbound web links: absolute http(s) only, so a page can never carry javascript: or data: URLs. */
export const WebUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    try {
      const url = new URL(value);
      return SAFE_PROTOCOLS.has(url.protocol) && url.hostname.includes(".");
    } catch {
      return false;
    }
  }, "must be an http(s) address");

export const Phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 ()-]{2,24}$/, "digits, spaces, ( ) and - only, optional leading +");

export const Email = z.email().max(254);

export const HexColour = z.string().regex(/^#[0-9a-fA-F]{6}$/, "a colour like #0E7C66");

export const ShortText = (max: number) => z.string().trim().min(1).max(max);
export const OptionalText = (max: number) => z.string().trim().max(max).optional();

/** Assets are stored by the host; the document only refers to them by id. */
export const AssetId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);

/**
 * An image the host stores, as passed to publish in `assets`: its public URL, or the URL plus
 * its size and resized copies, which give published pages srcset and width/height (no layout
 * shift).
 */
export const AssetRef = z.union([
  HttpUrl,
  z.object({
    url: HttpUrl,
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    variants: z.array(z.object({ url: HttpUrl, width: z.number().int().positive() })).max(10).optional(),
  }),
]);
export type AssetRef = z.infer<typeof AssetRef>;
