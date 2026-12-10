import { z } from "zod";
import { THEME_PRESETS } from "./tokens";
import businessCard from "../definitions/page-types/business_card.json" with { type: "json" };
import campaign from "../definitions/page-types/campaign.json" with { type: "json" };
import linkInBio from "../definitions/page-types/link_in_bio.json" with { type: "json" };
import productsServices from "../definitions/page-types/products_services.json" with { type: "json" };
import bioClassic from "../definitions/templates/bio_classic.json" with { type: "json" };
import campaignLaunch from "../definitions/templates/campaign_launch.json" with { type: "json" };
import cardClassic from "../definitions/templates/card_classic.json" with { type: "json" };
import shopGrid from "../definitions/templates/shop_grid.json" with { type: "json" };
import bioNight from "../definitions/templates/bio_night.json" with { type: "json" };
import cardMinimal from "../definitions/templates/card_minimal.json" with { type: "json" };
import shopCafe from "../definitions/templates/shop_cafe.json" with { type: "json" };
import campaignEvent from "../definitions/templates/campaign_event.json" with { type: "json" };
import { blockDefinitions, getBlockDefinition } from "./blocks";
import { Block, Layout, Seo, Theme } from "./document";
import { Id } from "./primitives";

/**
 * Page types and templates are data (JSON files in definitions/). Adding a template or a page
 * type built from existing blocks is a new file plus one import line here; no editor or
 * renderer change.
 */
export const PageTypeDefinition = z.object({
  type_id: Id,
  name: z.string().min(1),
  description: z.string(),
  category: z.string(),
  icon: z.string(),
  version: z.number().int().positive(),
  enabled: z.boolean(),
  default_template_id: Id,
  allowed_blocks: z.array(z.string()).min(1),
  required_blocks: z.array(z.string()),
  default_layout: Layout,
});

export const TemplateDefinition = z.object({
  template_id: Id,
  page_type_id: Id,
  name: z.string().min(1),
  description: z.string(),
  version: z.number().int().positive(),
  enabled: z.boolean(),
  preview_image: z.string().optional(),
  theme: Theme,
  layout: Layout,
  seo: Seo,
  blocks: z.array(Block),
});

export type PageTypeDefinition = z.infer<typeof PageTypeDefinition>;
export type TemplateDefinition = z.infer<typeof TemplateDefinition>;

const PAGE_TYPES = [linkInBio, businessCard, productsServices, campaign].map((d) => PageTypeDefinition.parse(d));
const TEMPLATES = [bioClassic, bioNight, cardClassic, cardMinimal, shopGrid, shopCafe, campaignLaunch, campaignEvent].map((d) => TemplateDefinition.parse(d));

export function pageTypes(): PageTypeDefinition[] {
  return PAGE_TYPES;
}

export function templates(): TemplateDefinition[] {
  return TEMPLATES;
}

export function getPageType(id: string): PageTypeDefinition | undefined {
  return PAGE_TYPES.find((t) => t.type_id === id);
}

export function getTemplate(id: string): TemplateDefinition | undefined {
  return TEMPLATES.find((t) => t.template_id === id);
}

export interface CatalogBlock {
  type: string;
  version: number;
  name: string;
  description: string;
  category: string;
  icon: string;
  defaults: unknown;
  responsive: Record<string, readonly string[]>;
  style: Record<string, readonly string[]>;
  /** JSON Schema of the block's props; the editor builds its property form from it. */
  schema: unknown;
}

export interface Catalog {
  version: string;
  /** JSON Schemas of the page-level settings, for the editor's page settings form. */
  page_schemas: { theme: unknown; layout: unknown; seo: unknown };
  /** Colour sets the editor offers for the theme. */
  theme_presets: typeof THEME_PRESETS;
  page_types: PageTypeDefinition[];
  templates: TemplateDefinition[];
  blocks: CatalogBlock[];
}

let cached: Catalog | undefined;

/** Everything a host or the editor needs to offer page types, templates and blocks. */
export function getCatalog(): Catalog {
  if (cached) return cached;
  const blocks = blockDefinitions().map((b) => ({
    type: b.type,
    version: b.version,
    name: b.name,
    description: b.description,
    category: b.category,
    icon: b.icon,
    defaults: b.defaults,
    responsive: b.responsive ?? {},
    style: b.style ?? {},
    schema: z.toJSONSchema(b.props, { io: "input", unrepresentable: "any" }),
  }));
  const toSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  const page_schemas = { theme: toSchema(Theme), layout: toSchema(Layout), seo: toSchema(Seo) };
  const body = { page_schemas, theme_presets: THEME_PRESETS, page_types: PAGE_TYPES.filter((t) => t.enabled), templates: TEMPLATES.filter((t) => t.enabled), blocks };
  cached = { version: fingerprint(JSON.stringify(body)), ...body };
  return cached;
}

/** Short content hash (FNV-1a), so hosts can cache the catalog by version. */
function fingerprint(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Problems in the definitions themselves; the test suite asserts this is empty. */
export function definitionProblems(): string[] {
  const problems: string[] = [];
  for (const t of PAGE_TYPES) {
    for (const b of [...t.allowed_blocks, ...t.required_blocks]) {
      if (!getBlockDefinition(b)) problems.push(`page type ${t.type_id}: unknown block ${b}`);
    }
    for (const b of t.required_blocks) {
      if (!t.allowed_blocks.includes(b)) problems.push(`page type ${t.type_id}: required block ${b} is not allowed`);
    }
    if (!getTemplate(t.default_template_id)) problems.push(`page type ${t.type_id}: no template ${t.default_template_id}`);
  }
  for (const t of TEMPLATES) {
    if (!getPageType(t.page_type_id)) problems.push(`template ${t.template_id}: unknown page type ${t.page_type_id}`);
  }
  return problems;
}
