/**
 * Turns a block's JSON Schema (from the catalog) into form fields. Covers what the block
 * schemas use: strings (text, long text, URL, email, phone, colour), enums, booleans, small
 * number unions, nullable asset ids and arrays of objects (repeatable items).
 */
export type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
  const?: unknown;
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  maxLength?: number;
  maxItems?: number;
  format?: string;
  pattern?: string;
  default?: unknown;
  description?: string;
  /** Show the field only while each named sibling field has one of the listed values. */
  "x-show-when"?: Record<string, unknown[]>;
};

/** Hint text and conditional visibility, from the schema's description and x-show-when. */
export interface FieldMeta {
  hint?: string;
  showWhen?: Record<string, unknown[]>;
}

export type Field = FieldMeta &
  (
    | { kind: "text"; key: string; label: string; required: boolean; maxLength?: number; multiline: boolean; inputType: "text" | "url" | "email" | "tel" }
    | { kind: "colour"; key: string; label: string; required: boolean }
    | { kind: "select"; key: string; label: string; required: boolean; options: (string | number)[] }
    | { kind: "toggle"; key: string; label: string; required: boolean }
    | { kind: "asset"; key: string; label: string; required: boolean }
    | { kind: "items"; key: string; label: string; required: boolean; item: Field[]; maxItems?: number }
    | { kind: "unsupported"; key: string; label: string; required: boolean }
  );

/** Whether a field applies to the current values of its form (x-show-when). */
export function isShown(field: Field, values: Record<string, unknown>): boolean {
  return Object.entries(field.showWhen ?? {}).every(([key, allowed]) => allowed.includes(values[key]));
}

const LABELS: Record<string, string> = {
  url: "Link",
  avatar_asset_id: "Profile photo",
  cover_asset_id: "Cover image",
  asset_id: "Image",
  og_image_asset_id: "Sharing image",
  job_title: "Job title",
  office_phone: "Office phone",
  noindex: "Hide from search engines",
  cta_label: "Button label",
  cta_url: "Button link",
  price_label: "Currency or price note",
  map_url: "Map link (optional; made from the address if empty)",
  link_label: "Link text",
  tagline: "Small text above the headline",
  alt: "Image description",
  hours: "Opening hours",
  columns: "Columns",
  layout: "Layout",
  align: "Alignment",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  action: "Opens",
  username: "Username",
  message: "Ready-typed message",
  start: "Bot start parameter",
  invite_link: "Invite or channel link",
  share_url: "Link to share",
  colour: "Colour",
};

const OPTION_LABELS: Record<string, string> = {
  noto_sans: "Sans (Noto Sans, Ethiopic included)",
  noto_serif: "Serif (Noto Serif, Ethiopic included)",
  system: "Device font (fastest)",
  filled: "Filled",
  outline: "Outline",
  soft: "Soft",
  shadow: "Raised",
  square: "Square",
  rounded: "Rounded",
  pill: "Pill",
  light: "Light",
  dark: "Dark",
  narrow: "Narrow",
  medium: "Medium",
  wide: "Wide",
  compact: "Compact",
  normal: "Normal",
  relaxed: "Relaxed",
  whatsapp: "WhatsApp",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  tiktok: "TikTok",
  brand: "App colour",
  theme: "Page button style",
};

/** Option labels that depend on the field ("chat" reads differently for each app). */
const KEYED_OPTION_LABELS: Record<string, Record<string, string>> = {
  action: {
    chat: "A chat with you",
    channel: "Your channel",
    group: "Your public group",
    bot: "Your bot",
    invite: "A private group or channel (invite link)",
    catalog: "Your business catalogue",
    share: "Share a link",
  },
};

/** A readable label for an enum value; "16:9" and numbers stay as they are. */
export function optionLabel(key: string, value: string | number): string {
  // "soft" means a light fill for buttons and slightly rounded corners for radius.
  if (key === "radius" && value === "soft") return "Slightly rounded";
  if (typeof value === "number") return String(value);
  const keyed = KEYED_OPTION_LABELS[key]?.[value];
  if (keyed) return keyed;
  return OPTION_LABELS[value] ?? value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
}

export function labelFor(key: string): string {
  return LABELS[key] ?? key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, " ");
}

/** The non-null branch of `anyOf: [X, {type: "null"}]`, which zod emits for nullable fields. */
function unwrapNullable(schema: JsonSchema): JsonSchema {
  const branches = schema.anyOf ?? schema.oneOf;
  if (!branches) return schema;
  const rest = branches.filter((b) => b.type !== "null");
  return rest.length === 1 ? rest[0]! : schema;
}

export function fieldFor(key: string, raw: JsonSchema, required: boolean): Field {
  const meta: FieldMeta = {
    ...(raw.description ? { hint: raw.description } : {}),
    ...(raw["x-show-when"] ? { showWhen: raw["x-show-when"] } : {}),
  };
  return { ...baseField(key, raw, required), ...meta } as Field;
}

function baseField(key: string, raw: JsonSchema, required: boolean): Field {
  const schema = unwrapNullable(raw);
  const label = labelFor(key);
  const branches = schema.anyOf ?? schema.oneOf;
  if (branches && branches.every((b) => b.const !== undefined)) {
    return { kind: "select", key, label, required, options: branches.map((b) => b.const as string | number) };
  }
  if (schema.enum) return { kind: "select", key, label, required, options: schema.enum as (string | number)[] };
  if (key.endsWith("asset_id")) return { kind: "asset", key, label, required };
  if (schema.type === "boolean") return { kind: "toggle", key, label, required };
  if (schema.type === "array" && schema.items?.type === "object") {
    return { kind: "items", key, label, required, item: fieldsFor(schema.items).filter((f) => f.key !== "id"), ...(schema.maxItems ? { maxItems: schema.maxItems } : {}) };
  }
  if (schema.type === "string") {
    if (schema.pattern === "^#[0-9a-fA-F]{6}$") return { kind: "colour", key, label, required };
    const inputType = schema.format === "email" ? "email" : key === "url" || key === "website" ? "url" : key.includes("phone") || key === "whatsapp" ? "tel" : "text";
    return { kind: "text", key, label, required, inputType, multiline: (schema.maxLength ?? 0) > 120, ...(schema.maxLength ? { maxLength: schema.maxLength } : {}) };
  }
  return { kind: "unsupported", key, label, required };
}

export function fieldsFor(schema: JsonSchema): Field[] {
  const required = new Set(schema.required ?? []);
  return Object.entries(schema.properties ?? {}).map(([key, prop]) => fieldFor(key, prop, required.has(key)));
}
