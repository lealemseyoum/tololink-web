import { getBlockDefinition } from "./blocks";
import { getPageType, getTemplate } from "./catalog";
import { SCHEMA_VERSION, type Block, type PageDocument } from "./document";

export class UnknownTemplateError extends Error {}

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

/** A new random id with a prefix: `b_` for blocks, `i_` for items. */
export function newId(prefix: "b" | "i", random: () => number = Math.random): string {
  let s = "";
  for (let i = 0; i < 8; i++) s += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `${prefix}_${s}`;
}

/** Copies a block with fresh ids for it and its items (used for templates and "duplicate"). */
export function cloneBlock(block: Block, random?: () => number): Block {
  const copy = structuredClone(block);
  copy.id = newId("b", random);
  for (const value of Object.values(copy.props)) {
    if (Array.isArray(value)) {
      for (const item of value) if (item && typeof item === "object" && "id" in item) item.id = newId("i", random);
    }
  }
  return copy;
}

/** A new page from a template. Pages copy their template and never follow later template edits. */
export function createFromTemplate(templateId: string, random?: () => number): PageDocument {
  const template = getTemplate(templateId);
  const pageType = template && getPageType(template.page_type_id);
  if (!template || !pageType) throw new UnknownTemplateError(`unknown template ${templateId}`);
  return {
    schema_version: SCHEMA_VERSION,
    page_type: { id: pageType.type_id, version: pageType.version },
    template: { id: template.template_id, version: template.version },
    settings: {},
    theme: structuredClone(template.theme),
    layout: structuredClone(template.layout),
    seo: structuredClone(template.seo),
    blocks: template.blocks.map((b) => ({ ...cloneBlock(b as Block, random), sample: true })),
  };
}

/**
 * A new page with nothing but the page type's required blocks (with their defaults, marked as
 * sample content) and the look of the page type's default template: "start from scratch".
 */
export function createBlank(pageTypeId: string, random?: () => number): PageDocument {
  const pageType = getPageType(pageTypeId);
  const template = pageType && getTemplate(pageType.default_template_id);
  if (!pageType || !template) throw new UnknownTemplateError(`unknown page type ${pageTypeId}`);
  const blocks = pageType.required_blocks.map((type) => {
    const def = getBlockDefinition(type)!;
    const block: Block = { id: "b_new", type, version: def.version, visible: true, props: structuredClone(def.defaults) as Record<string, unknown> };
    return { ...cloneBlock(block, random), sample: true };
  });
  return {
    schema_version: SCHEMA_VERSION,
    page_type: { id: pageType.type_id, version: pageType.version },
    template: null,
    settings: {},
    theme: structuredClone(template.theme),
    layout: structuredClone(pageType.default_layout),
    seo: { title: pageType.name, description: "", og_image_asset_id: null, noindex: false },
    blocks,
  };
}
