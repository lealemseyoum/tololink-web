import { getCatalog } from "@tololink-pages/core";
import { describe, expect, it } from "vitest";
import { fieldsFor, isShown, optionLabel, type JsonSchema } from "../src/schema-form/fields";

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
    expect(profile.find((f) => f.key === "avatar_asset_id")).toMatchObject({ kind: "asset", label: "Profile photo" });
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

  it("shows Telegram and WhatsApp fields only for the actions they apply to", () => {
    const telegram = fieldsFor(schemaOf("telegram"));
    const shown = (action: string) => telegram.filter((f) => isShown(f, { action })).map((f) => f.key);
    expect(shown("chat")).toEqual(["action", "label", "username", "phone", "message"]);
    expect(shown("bot")).toEqual(["action", "label", "username", "start"]);
    expect(shown("invite")).toEqual(["action", "label", "invite_link"]);
    expect(shown("share")).toEqual(["action", "label", "message", "share_url"]);
    expect(telegram.find((f) => f.key === "username")).toMatchObject({ label: "Username", hint: expect.stringContaining("@abebe_shop") });
    expect(optionLabel("action", "invite")).toBe("A private group or channel (invite link)");
    const whatsapp = fieldsFor(schemaOf("whatsapp"));
    expect(whatsapp.find((f) => f.key === "phone")).toMatchObject({ inputType: "tel" });
    expect(whatsapp.filter((f) => isShown(f, { action: "catalog" })).map((f) => f.key)).toEqual(["action", "label", "phone"]);
    expect(fieldsFor(schemaOf("contact")).find((f) => f.key === "whatsapp")).toMatchObject({ label: "WhatsApp", inputType: "tel" });
  });
});
