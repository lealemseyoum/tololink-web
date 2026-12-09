import { getBlockDefinition } from "./blocks";
import type { PageDocument } from "./document";

export interface PageLink {
  /** What the host's `links` map is keyed by: `<block id>` or `<block id>/<sub key>`. */
  key: string;
  url: string;
  block_id: string;
  item_id?: string;
}

/**
 * Every outbound web link that a published page would contain (visible blocks and items only),
 * in page order. The host decides what each becomes (a short link, a checked URL, itself)
 * and passes the result to publish as `links`.
 */
export function extractLinks(doc: PageDocument): PageLink[] {
  const out: PageLink[] = [];
  for (const block of doc.blocks) {
    if (!block.visible) continue;
    const def = getBlockDefinition(block.type);
    if (!def?.links) continue;
    for (const link of def.links(block.props as never, block.id)) {
      out.push({ key: link.key, url: link.url, block_id: block.id, ...(link.item_id ? { item_id: link.item_id } : {}) });
    }
  }
  return out;
}
