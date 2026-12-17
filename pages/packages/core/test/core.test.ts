import { fixtures } from "@tololink-pages/fixtures";
import { describe, expect, it } from "vitest";
import {
  buildVCard,
  cloneBlock,
  createBlank,
  createFromTemplate,
  definitionProblems,
  extractLinks,
  getCatalog,
  migrate,
  MigrationError,
  validate,
  vcardFileName,
  type PageDocument,
} from "../src";

function seeded(seed = 1): () => number {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function valid(input: unknown): PageDocument {
  const result = validate(input);
  if (!result.ok) throw new Error(JSON.stringify(result.errors, null, 2));
  return result.doc;
}

describe("catalog", () => {
  it("has consistent definitions", () => {
    expect(definitionProblems()).toEqual([]);
  });

  it("lists page types, templates and blocks with JSON Schemas", () => {
    const catalog = getCatalog();
    expect(catalog.page_types.map((t) => t.type_id)).toEqual(["link_in_bio", "business_card", "products_services", "campaign"]);
    expect(catalog.templates.map((t) => t.template_id)).toEqual(["bio_classic", "bio_night", "card_classic", "card_minimal", "shop_grid", "shop_cafe", "campaign_launch", "campaign_event"]);
    expect(catalog.blocks.map((b) => b.type)).toEqual([
      "button", "contact", "divider", "features", "gallery", "heading", "hero", "image", "link_list", "location", "product_service", "profile", "save_contact", "share", "social", "telegram", "text", "whatsapp",
    ]);
    const button = catalog.blocks.find((b) => b.type === "button")!;
    expect(button.schema).toMatchObject({ type: "object", required: ["label", "url"] });
    expect(catalog.version).toMatch(/^[0-9a-f]{8}$/);
    expect(getCatalog()).toBe(catalog); // cached
  });
});

describe("createFromTemplate", () => {
  for (const t of getCatalog().templates) {
    it(`creates a valid ${t.template_id} page with fresh ids`, () => {
      const doc = valid(createFromTemplate(t.template_id, seeded()));
      expect(doc.template).toEqual({ id: t.template_id, version: t.version });
      expect(doc.blocks.map((b) => b.id)).not.toContain(t.blocks[0]!.id);
      expect(doc.blocks.every((b) => /^b_[a-z0-9]{8}$/.test(b.id))).toBe(true);
      expect(doc.blocks.every((b) => b.sample === true)).toBe(true);
    });
  }

  it("offers at least two templates per page type", () => {
    for (const t of getCatalog().page_types) {
      expect(getCatalog().templates.filter((x) => x.page_type_id === t.type_id).length, t.type_id).toBeGreaterThanOrEqual(2);
    }
  });

  it("refuses unknown templates", () => {
    expect(() => createFromTemplate("nope")).toThrow("unknown template");
  });

  it("clones blocks with fresh item ids", () => {
    const doc = createFromTemplate("bio_classic", seeded(7));
    const list = doc.blocks.find((b) => b.type === "link_list")!;
    const copy = cloneBlock(list, seeded(9));
    const ids = (b: typeof list) => (b.props["items"] as { id: string }[]).map((i) => i.id);
    expect(copy.id).not.toBe(list.id);
    expect(ids(copy)).not.toEqual(ids(list));
  });
});

describe("createBlank", () => {
  for (const t of getCatalog().page_types) {
    it(`creates a valid blank ${t.type_id} page with only its required blocks`, () => {
      const doc = valid(createBlank(t.type_id, seeded()));
      expect(doc.template).toBeNull();
      expect(doc.blocks.map((b) => b.type)).toEqual(t.required_blocks);
      expect(doc.blocks.every((b) => b.sample)).toBe(true);
    });
  }

  it("refuses unknown page types", () => {
    expect(() => createBlank("nope")).toThrow("unknown page type");
  });
});

describe("validate", () => {
  it("matches each fixture's valid flag", () => {
    for (const [name, fx] of Object.entries(fixtures)) {
      expect({ name, ok: validate(fx.doc).ok }).toEqual({ name, ok: fx.valid });
    }
  });

  const base = () => structuredClone(fixtures["business-card"]!.doc) as PageDocument;

  it("refuses javascript: and relative URLs", () => {
    const doc = base();
    (doc.blocks[2]!.props as Record<string, unknown>)["website"] = "javascript:alert(1)";
    const result = validate(doc);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toMatchObject({ block_id: "b_contact", path: ["blocks", 2, "props", "website"] });
  });

  it("enforces the page type's allowed and required blocks", () => {
    const doc = base();
    doc.page_type.id = "link_in_bio"; // save_contact isn't allowed there
    const result = validate(doc);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.map((e) => e.message)).toContain("Save contact blocks aren't available on Link-in-bio pages");

    const card = base();
    card.blocks = card.blocks.filter((b) => b.type !== "save_contact");
    const missing = validate(card);
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.errors.map((e) => e.message)).toContain("This page needs a save contact block");
  });

  it("refuses duplicate ids, unknown styles and unknown wide-screen settings", () => {
    const doc = base();
    doc.blocks[1]!.id = "b_profile";
    doc.blocks[3]!.style = { align: "justify" };
    doc.blocks[0]!.responsive = { wide: { layout: "grid" } };
    const result = validate(doc);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.map((e) => e.message)).toEqual(
        expect.arrayContaining(["duplicate block id b_profile", "style align=justify isn't supported", "wide-screen layout=grid isn't supported"]),
      );
    }
  });

  it("refuses markup-shaped rich text", () => {
    const doc = base();
    (doc.blocks[3]!.props as { doc: unknown }).doc = { type: "doc", content: [{ type: "html", html: "<script>" }] };
    expect(validate(doc).ok).toBe(false);
  });

  it("asks for migrate when a block is older than its definition", () => {
    const doc = base();
    doc.blocks[0]!.version = 0 as never;
    expect(validate(doc).ok).toBe(false);
  });
});

describe("theme backdrop", () => {
  const base = () => structuredClone(fixtures["link-in-bio-basic"]!.doc) as PageDocument;
  const withBackdrop = (backdrop: unknown) => {
    const doc = base();
    (doc.theme as Record<string, unknown>)["backdrop"] = backdrop;
    return doc;
  };

  it("is optional, so every page made before it still validates unchanged", () => {
    const doc = base();
    expect(doc.theme).not.toHaveProperty("backdrop");
    expect(valid(doc).theme).not.toHaveProperty("backdrop");
    expect(doc.schema_version).toBe(1);
  });

  it("accepts a gradient and a picture", () => {
    expect(valid(withBackdrop({ kind: "gradient", from: "#0E7C66", to: "#12304A", angle: 160 })).theme.backdrop?.kind).toBe("gradient");
    expect(valid(withBackdrop({ kind: "image", image_asset_id: "a_cover", overlay: 60 })).theme.backdrop?.kind).toBe("image");
  });

  it.each([
    ["an unknown kind", { kind: "video", url: "https://example.com/a.mp4" }],
    ["a gradient colour that is not a hex colour", { kind: "gradient", from: "red", to: "#12304A", angle: 0 }],
    ["an angle out of range", { kind: "gradient", from: "#0E7C66", to: "#12304A", angle: 360 }],
    ["a picture without an asset", { kind: "image", overlay: 60 }],
    ["an overlay below the minimum", { kind: "image", image_asset_id: "a_cover", overlay: 10 }],
    ["an overlay above the maximum", { kind: "image", image_asset_id: "a_cover", overlay: 100 }],
  ])("rejects %s", (_name, backdrop) => {
    expect(validate(withBackdrop(backdrop)).ok).toBe(false);
  });

  it("names the picture's key so the host's publish finds it (it ends in asset_id)", () => {
    const keys: string[] = [];
    const walk = (value: unknown, path: string[]): void => {
      if (Array.isArray(value)) return value.forEach((v, i) => walk(v, [...path, String(i)]));
      if (typeof value !== "object" || value === null) return;
      for (const [k, v] of Object.entries(value)) (k.endsWith("asset_id") && typeof v === "string" ? keys.push([...path, k].join(".")) : walk(v, [...path, k]));
    };
    walk(withBackdrop({ kind: "image", image_asset_id: "a_cover", overlay: 60 }), []);
    expect(keys).toContain("theme.backdrop.image_asset_id");
  });
});

describe("migrate", () => {
  it("returns a copy of a current document unchanged", () => {
    const doc = fixtures["business-card"]!.doc;
    const migrated = migrate(doc);
    expect(migrated).toEqual(doc);
    expect(migrated).not.toBe(doc);
  });

  it("refuses documents newer than the engine", () => {
    expect(() => migrate({ schema_version: 99, blocks: [] })).toThrow(MigrationError);
    expect(() => migrate({ blocks: [] })).toThrow("missing schema_version");
  });
});

describe("extractLinks", () => {
  it("lists visible outbound links with stable keys, in page order", () => {
    const links = extractLinks(valid(fixtures["link-in-bio-basic"]!.doc));
    expect(links).toEqual([
      { key: "b_links/i_shop", url: "https://shop.example.com/", block_id: "b_links", item_id: "i_shop" },
      { key: "b_links/i_blog", url: "https://blog.example.com/", block_id: "b_links", item_id: "i_blog" },
      { key: "b_cta", url: "https://maps.example.com/roastery", block_id: "b_cta" },
    ]);
  });

  it("covers contact websites, rich text links and social profiles", () => {
    const keys = extractLinks(valid(fixtures["business-card"]!.doc)).map((l) => l.key);
    expect(keys).toEqual(["b_contact/website", "b_text/t0", "b_social/i_linkedin", "b_social/i_x"]);
    // The fixture's context provides exactly these, so the renderer can require them.
    expect(Object.keys((fixtures["business-card"]!.context as { links: object }).links).sort()).toEqual([...keys].sort());
  });
});

describe("buildVCard", () => {
  const card = () => valid(fixtures["business-card"]!.doc);

  it("builds a vCard 3.0 with CRLF lines and escaped text", () => {
    const vcf = buildVCard(card())!;
    expect(vcf.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")).toBe(true);
    expect(vcf).toContain("N:Tesfaye;Selam;;;\r\n");
    expect(vcf).toContain("FN:Selam Tesfaye\r\n");
    expect(vcf).toContain("ORG:Tolo PLC\r\n");
    expect(vcf).toContain("TEL;TYPE=CELL,VOICE:+251 911 234567\r\n");
    expect(vcf).toContain("EMAIL;TYPE=INTERNET:selam@tolo.example\r\n");
    expect(vcf).toContain("ADR;TYPE=WORK:;;Bole Road\\, Addis Ababa;;;;\r\n");
    expect(vcf).toContain("NOTE:Helping shops sell online\; Addis Ababa\r\n");
    expect(vcf).toContain("X-SOCIALPROFILE;TYPE=linkedin:https://linkedin.com/in/selam\r\n");
    expect(vcf.endsWith("END:VCARD\r\n")).toBe(true);
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const vcf = buildVCard(card(), { type: "JPEG", base64: "A".repeat(300) })!;
    for (const line of vcf.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const doc = card();
    (doc.blocks[0]!.props as { bio: string }).bio = "ቡና ".repeat(40);
    const unfolded = buildVCard(doc)!.replace(/\r\n /g, "");
    expect(unfolded).toContain("NOTE:" + "ቡና ".repeat(40).trimEnd());
  });

  it("is null without a save_contact block, and names the file after the person", () => {
    const doc = card();
    expect(vcardFileName(doc)).toBe("Selam Tesfaye.vcf");
    doc.blocks = doc.blocks.filter((b) => b.type !== "save_contact");
    expect(buildVCard(doc)).toBeNull();
  });
});

describe("release 2 blocks", () => {
  it("creates valid pages from the new templates", () => {
    for (const id of ["shop_grid", "campaign_launch"]) {
      const result = validate(createFromTemplate(id));
      expect(result.ok, JSON.stringify(result)).toBe(true);
    }
  });

  it("needs both a label and a link for the hero button", () => {
    const doc = createFromTemplate("campaign_launch");
    const hero = doc.blocks.find((b) => b.type === "hero")!;
    delete hero.props["cta_url"];
    const result = validate(doc);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors[0]!.path).toEqual(["blocks", 0, "props", "cta_url"]);
  });

  it("only lists product buttons that are visible and have a link, and maps a location", () => {
    const doc = createFromTemplate("shop_grid");
    const products = doc.blocks.find((b) => b.type === "product_service")!;
    (products.props["items"] as { visible: boolean }[])[1]!.visible = false;
    const links = extractLinks(doc);
    const productLinks = links.filter((l) => l.block_id === products.id);
    const items = products.props["items"] as { id: string; cta_url?: string }[];
    expect(items.length).toBeGreaterThan(2);
    expect(productLinks.map((l) => l.item_id)).toEqual(items.filter((_, i) => i !== 1 && items[i]!.cta_url).map((i) => i.id));
    const location = links.find((l) => l.key === doc.blocks.find((b) => b.type === "location")!.id)!;
    expect(location.url).toBe("https://www.google.com/maps/search/?api=1&query=Bole%20Road%2C%20Addis%20Ababa");
  });

  it("limits wider-screen columns to the allowed values", () => {
    const doc = createFromTemplate("shop_grid");
    doc.blocks.find((b) => b.type === "product_service")!.responsive = { wide: { columns: "5" } };
    expect(validate(doc).ok).toBe(false);
  });

  it("keeps campaign pages from dropping their hero", () => {
    const doc = createFromTemplate("campaign_launch");
    doc.blocks = doc.blocks.filter((b) => b.type !== "hero");
    const result = validate(doc);
    expect(!result.ok && result.errors.map((e) => e.message)).toContain("This page needs a hero block");
  });
});

describe("URL safety", () => {
  it("accepts only absolute http(s) URLs", async () => {
    const { isHttpUrl, AssetRef, HttpUrl } = await import("../src");
    for (const ok of ["https://tolink.et/k3x9a", "http://example.com/a?b=c#d", "HTTPS://EXAMPLE.COM/"]) expect(isHttpUrl(ok)).toBe(true);
    for (const bad of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " javascript:alert(1)",
      "java\tscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "//evil.example/x",
      "/relative",
      "not a url",
      "",
      null,
      42,
      `https://example.com/${"a".repeat(2100)}`,
    ]) {
      expect(isHttpUrl(bad), String(bad)).toBe(false);
    }
    expect(HttpUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(AssetRef.safeParse("javascript:alert(1)").success).toBe(false);
    expect(AssetRef.safeParse({ url: "https://cdn.example/a.webp", variants: [{ url: "data:image/png;base64,AA", width: 10 }] }).success).toBe(false);
    expect(AssetRef.safeParse({ url: "https://cdn.example/a.webp", width: 800, height: 600 }).success).toBe(true);
  });
});
