import { getCatalog } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { fieldsFor, type JsonSchema } from "../src/schema-form/fields";

const schemaOf = (type: string) => getCatalog().blocks.find((b) => b.type === type)!.schema as JsonSchema;

describe("schema-driven fields", () => {
  it("covers every block prop except rich text, which has its own editor", () => {
    for (const block of getCatalog().blocks) {
      const unsupported = fieldsFor(block.schema as JsonSchema).filter((f) => f.kind === "unsupported").map((f) => `${block.type}.${f.key}`);
      expect(unsupported).toEqual(block.type === "text" ? ["text.doc"] : []);
    }
  });

  it("maps the common shapes", () => {
    expect(fieldsFor(schemaOf("heading"))).toEqual([
      { kind: "text", key: "text", label: "Text", required: true, inputType: "text", multiline: false, maxLength: 120 },
      { kind: "select", key: "level", label: "Level", required: false, options: [2, 3] },
    ]);
    const profile = fieldsFor(schemaOf("profile"));
    expect(profile.find((f) => f.key === "avatar_asset_id")).toMatchObject({ kind: "asset", label: "Photo" });
    expect(profile.find((f) => f.key === "bio")).toMatchObject({ kind: "text", multiline: true });
    const links = fieldsFor(schemaOf("link_list"))[0]!;
    expect(links).toMatchObject({ kind: "items", maxItems: 50 });
    if (links.kind === "items") expect(links.item.map((f) => [f.key, f.kind])).toEqual([["label", "text"], ["description", "text"], ["url", "text"], ["visible", "toggle"]]);
    expect(fieldsFor(schemaOf("contact")).find((f) => f.key === "email")).toMatchObject({ inputType: "email" });
    expect(fieldsFor(schemaOf("social"))[0]).toMatchObject({ kind: "items" });
  });

  it("maps page settings, including colours", () => {
    const theme = fieldsFor(getCatalog().page_schemas.theme as JsonSchema);
    expect(theme.find((f) => f.key === "primary")).toMatchObject({ kind: "colour" });
    expect(theme.find((f) => f.key === "font")).toMatchObject({ kind: "select", options: ["noto_sans", "noto_serif", "system"] });
  });
});
