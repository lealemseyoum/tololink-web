import { z } from "zod";
import { AssetId, HexColour, Id, OptionalText } from "./primitives";

export const SCHEMA_VERSION = 1 as const;

export const Theme = z.object({
  appearance: z.enum(["light", "dark"]),
  primary: HexColour,
  background: HexColour,
  text: HexColour,
  font: z.enum(["noto_sans", "noto_serif", "system"]),
  button: z.enum(["filled", "outline", "soft", "shadow"]),
  radius: z.enum(["square", "soft", "rounded", "pill"]),
});

export const Layout = z.object({
  width: z.enum(["narrow", "medium", "wide"]),
  spacing: z.enum(["compact", "normal", "relaxed"]),
});

export const Seo = z.object({
  title: z.string().trim().min(1).max(70),
  description: z.string().trim().max(200),
  og_image_asset_id: AssetId.nullable(),
  noindex: z.boolean(),
  /** Language of the page's text; "auto" (or absent) guesses Amharic or English from the title. */
  language: z.enum(["auto", "en", "am"]).optional(),
});

const SettingValue = z.union([z.string().max(40), z.number(), z.boolean()]);

/** A block as stored; its `props` are checked against the block type's own schema by validate(). */
export const Block = z.object({
  id: Id,
  type: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),
  version: z.number().int().positive(),
  visible: z.boolean(),
  props: z.record(z.string(), z.unknown()),
  style: z.record(z.string(), z.string().max(40)).optional(),
  responsive: z.object({ wide: z.record(z.string(), SettingValue).optional() }).optional(),
  /**
   * Placeholder content copied from a template or a blank page, not yet edited. The editor
   * marks it "Sample content" and clears the flag on the first edit; renderers ignore it.
   */
  sample: z.boolean().optional(),
});

export const PageDocument = z.object({
  schema_version: z.literal(SCHEMA_VERSION),
  page_type: z.object({ id: Id, version: z.number().int().positive() }),
  template: z.object({ id: Id, version: z.number().int().positive() }).nullable(),
  settings: z.record(z.string(), SettingValue),
  theme: Theme,
  layout: Layout,
  seo: Seo,
  blocks: z.array(Block).max(100),
});

export type Theme = z.infer<typeof Theme>;
export type Layout = z.infer<typeof Layout>;
export type Seo = z.infer<typeof Seo>;
export type Block<TProps = Record<string, unknown>> = Omit<z.infer<typeof Block>, "props"> & { props: TProps };
export type PageDocument = Omit<z.infer<typeof PageDocument>, "blocks"> & { blocks: Block[] };

