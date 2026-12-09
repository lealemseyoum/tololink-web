import { getBlockDefinition } from "./blocks";
import { SCHEMA_VERSION } from "./document";

type Json = Record<string, unknown>;

/**
 * Document-level migrations, keyed by the schema_version they upgrade from. Empty while the
 * schema is at version 1; a breaking change to the document adds `1: (doc) => ...` here.
 */
const DOCUMENT_MIGRATIONS: Record<number, (doc: Json) => Json> = {};

export class MigrationError extends Error {}

/**
 * Brings a stored document of any older version to the current one: document migrations
 * first, then each block's own migrations. Hosts call it before handing a stored document to
 * the editor or to publish. Unknown block types are left as they are (the renderer skips them).
 */
export function migrate(input: unknown): Json {
  if (typeof input !== "object" || input === null) throw new MigrationError("a document must be an object");
  let doc = structuredClone(input) as Json;
  let version = Number(doc["schema_version"]);
  if (!Number.isInteger(version) || version < 1) throw new MigrationError("missing schema_version");
  if (version > SCHEMA_VERSION) throw new MigrationError(`schema_version ${version} is newer than this engine (${SCHEMA_VERSION})`);
  while (version < SCHEMA_VERSION) {
    const step = DOCUMENT_MIGRATIONS[version];
    if (!step) throw new MigrationError(`no migration from schema_version ${version}`);
    doc = step(doc);
    version += 1;
    doc["schema_version"] = version;
  }
  const blocks = Array.isArray(doc["blocks"]) ? (doc["blocks"] as Json[]) : [];
  for (const block of blocks) {
    const def = getBlockDefinition(String(block["type"]));
    if (!def) continue;
    let v = Number(block["version"]);
    while (v < def.version) {
      const step = def.migrations?.[v];
      if (!step) throw new MigrationError(`no migration for ${def.type} block from version ${v}`);
      block["props"] = step((block["props"] ?? {}) as Json);
      v += 1;
      block["version"] = v;
    }
  }
  return doc;
}
