import { z } from "zod";

export type BlockCategory = "profile" | "content" | "links" | "contact" | "layout" | "actions";

/** Display order and names of block categories in the editor library. */
export const BLOCK_CATEGORIES: { id: BlockCategory; name: string }[] = [
  { id: "profile", name: "Introduce" },
  { id: "content", name: "Content" },
  { id: "links", name: "Links and buttons" },
  { id: "contact", name: "Contact" },
  { id: "actions", name: "Actions" },
  { id: "layout", name: "Layout" },
];

/** An outbound web link inside a block; `key` is what the host's `links` map is keyed by. */
export interface BlockLink {
  key: string;
  url: string;
  item_id?: string;
}

export interface BlockDefinition<P extends z.ZodType = z.ZodType> {
  type: string;
  version: number;
  name: string;
  description: string;
  category: BlockCategory;
  icon: string;
  props: P;
  /** Props of a newly added block; must pass `props`. */
  defaults: z.infer<P>;
  /** Settings this block may change on wider screens, with their allowed values. */
  responsive?: Record<string, readonly string[]>;
  /** Style presets this block accepts. */
  style?: Record<string, readonly string[]>;
  /** Outbound web links, in display order. Keys: `<block id>` or `<block id>/<sub key>`. */
  links?: (props: z.infer<P>, blockId: string) => BlockLink[];
  /** Upgrades props from older versions of this block, keyed by the version they upgrade from. */
  migrations?: Record<number, (props: Record<string, unknown>) => Record<string, unknown>>;
  /** Repeatable items have ids that must be unique within the block. */
  itemsKey?: string;
}

const registry = new Map<string, BlockDefinition>();

export function defineBlock<P extends z.ZodType>(def: BlockDefinition<P>): BlockDefinition<P> {
  if (registry.has(def.type)) throw new Error(`block type ${def.type} is defined twice`);
  def.props.parse(def.defaults); // a block's defaults must always be valid
  registry.set(def.type, def as unknown as BlockDefinition);
  return def;
}

export function getBlockDefinition(type: string): BlockDefinition | undefined {
  return registry.get(type);
}

export function blockDefinitions(): BlockDefinition[] {
  return [...registry.values()].sort((a, b) => a.type.localeCompare(b.type));
}
