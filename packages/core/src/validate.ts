import type { z } from "zod";
import { getBlockDefinition } from "./blocks";
import { getPageType } from "./catalog";
import { PageDocument } from "./document";

export interface ValidationError {
  /** Path in the document, e.g. ["blocks", 2, "props", "items", 0, "url"]. */
  path: (string | number)[];
  block_id?: string;
  message: string;
}

export type ValidationResult = { ok: true; doc: PageDocument } | { ok: false; errors: ValidationError[] };

function fromZod(error: z.ZodError, prefix: (string | number)[], blockId?: string): ValidationError[] {
  return error.issues.map((issue) => ({
    path: [...prefix, ...issue.path.map((p) => (typeof p === "symbol" ? String(p) : p))],
    ...(blockId ? { block_id: blockId } : {}),
    message: issue.message,
  }));
}

/**
 * Checks a document the way publish needs it: the document shape, the page type's rules,
 * each block's props against its own schema, and unique ids. Returns the parsed document
 * (defaults filled in) when it is valid.
 */
export function validate(input: unknown): ValidationResult {
  const parsed = PageDocument.safeParse(input);
  if (!parsed.success) return { ok: false, errors: fromZod(parsed.error, []) };
  const doc = parsed.data as PageDocument;
  const errors: ValidationError[] = [];

  const pageType = getPageType(doc.page_type.id);
  if (!pageType) {
    errors.push({ path: ["page_type", "id"], message: `unknown page type ${doc.page_type.id}` });
  }

  const seen = new Set<string>();
  doc.blocks.forEach((block, index) => {
    const at: (string | number)[] = ["blocks", index];
    if (seen.has(block.id)) errors.push({ path: [...at, "id"], block_id: block.id, message: `duplicate block id ${block.id}` });
    seen.add(block.id);

    const def = getBlockDefinition(block.type);
    if (!def) {
      errors.push({ path: [...at, "type"], block_id: block.id, message: `unknown block type ${block.type}` });
      return;
    }
    if (pageType && !pageType.allowed_blocks.includes(block.type)) {
      errors.push({ path: [...at, "type"], block_id: block.id, message: `${def.name} blocks aren't available on ${pageType.name} pages` });
    }
    if (block.version !== def.version) {
      errors.push({ path: [...at, "version"], block_id: block.id, message: `block version ${block.version}; run migrate first` });
      return;
    }
    const props = def.props.safeParse(block.props);
    if (!props.success) {
      errors.push(...fromZod(props.error, [...at, "props"], block.id));
      return;
    }
    block.props = props.data as Record<string, unknown>;

    if (def.itemsKey) {
      const items = (block.props[def.itemsKey] ?? []) as { id: string }[];
      const ids = new Set<string>();
      items.forEach((item, i) => {
        if (ids.has(item.id)) {
          errors.push({ path: [...at, "props", def.itemsKey!, i, "id"], block_id: block.id, message: `duplicate item id ${item.id}` });
        }
        ids.add(item.id);
      });
    }
    for (const [key, value] of Object.entries(block.style ?? {})) {
      if (!def.style?.[key]?.includes(value)) {
        errors.push({ path: [...at, "style", key], block_id: block.id, message: `style ${key}=${value} isn't supported` });
      }
    }
    for (const [key, value] of Object.entries(block.responsive?.wide ?? {})) {
      if (!def.responsive?.[key]?.includes(String(value))) {
        errors.push({ path: [...at, "responsive", "wide", key], block_id: block.id, message: `wide-screen ${key}=${value} isn't supported` });
      }
    }
  });

  for (const required of pageType?.required_blocks ?? []) {
    if (!doc.blocks.some((b) => b.type === required)) {
      const name = getBlockDefinition(required)?.name ?? required;
      errors.push({ path: ["blocks"], message: `This page needs a ${name.toLowerCase()} block` });
    }
  }

  return errors.length ? { ok: false, errors } : { ok: true, doc };
}
