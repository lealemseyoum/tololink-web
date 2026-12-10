import { fixtures } from "@tololink-pages/fixtures";
import { describe, expect, it } from "vitest";
import {
  buildVCard,
  extractLinks,
  getCatalog,
  internationalNumber,
  telegramInviteUrl,
  telegramUrl,
  telegramUsername,
  validate,
  whatsappInviteUrl,
  whatsappUrl,
  type PageDocument,
} from "../src";

function page(blocks: unknown[], type = "link_in_bio"): unknown {
  const doc = structuredClone(fixtures["link-in-bio-basic"]!.doc) as PageDocument;
  doc.page_type.id = type;
  doc.blocks = [doc.blocks[0]!, ...(blocks as PageDocument["blocks"])];
  return doc;
}

const block = (type: string, props: Record<string, unknown>, id = "b_msg") => ({ id, type, version: 1, visible: true, props });

function errors(input: unknown): string[] {
  const result = validate(input);
  return result.ok ? [] : result.errors.map((e) => `${e.path.slice(3).join(".")}: ${e.message}`);
}

describe("phone numbers for chat links", () => {
  it.each([
    ["+251 911 234567", "251911234567"],
    ["0911 234 567", "251911234567"],
    ["0711-234567", "251711234567"],
    ["911234567", "251911234567"],
    ["251911234567", "251911234567"],
    ["00251 911 234567", "251911234567"],
    ["+1 (415) 555-0100", "14155550100"],
  ])("%s -> %s", (input, digits) => {
    expect(internationalNumber(input)).toBe(digits);
  });

  it.each(["0115 123456", "415 555 0100", "+0 123", "abc", "+251"])("refuses %s (no country code or not a number)", (input) => {
    expect(internationalNumber(input)).toBeNull();
  });
});

describe("Telegram addresses", () => {
  it("reads usernames from @name, name and t.me links", () => {
    expect(telegramUsername("@abebe_shop")).toBe("abebe_shop");
    expect(telegramUsername("https://t.me/abebe_shop/")).toBe("abebe_shop");
    expect(telegramUsername("telegram.me/AbebeShop")).toBe("AbebeShop");
    for (const bad of ["ab", "1abc5", "abc-def", "share", "joinchat", "abebe_", "a__bebe", "https://evil.com/abebe"]) {
      expect(telegramUsername(bad), bad).toBeNull();
    }
  });

  it("normalizes invite links to t.me/+hash", () => {
    expect(telegramInviteUrl("https://t.me/+AbCdEf123_-x")).toBe("https://t.me/+AbCdEf123_-x");
    expect(telegramInviteUrl("t.me/joinchat/AbCdEf123456")).toBe("https://t.me/+AbCdEf123456");
    expect(telegramInviteUrl("+AbCdEf123456")).toBe("https://t.me/+AbCdEf123456");
    expect(telegramInviteUrl("https://t.me/abebe")).toBeNull();
  });

  it("builds chat, channel, group, bot, invite and share links", () => {
    expect(telegramUrl({ action: "chat", username: "@abebe", message: "Hi, the 3-bedroom in Bole?" })).toBe("https://t.me/abebe?text=Hi%2C%20the%203-bedroom%20in%20Bole%3F");
    expect(telegramUrl({ action: "chat", phone: "0911 234567" })).toBe("https://t.me/+251911234567");
    expect(telegramUrl({ action: "channel", username: "addis_homes" })).toBe("https://t.me/addis_homes");
    expect(telegramUrl({ action: "group", username: "@addis_homes_chat" })).toBe("https://t.me/addis_homes_chat");
    expect(telegramUrl({ action: "bot", username: "AddisHomesBot", start: "bole_3br" })).toBe("https://t.me/AddisHomesBot?start=bole_3br");
    expect(telegramUrl({ action: "invite", invite_link: "t.me/joinchat/AbCdEf123456" })).toBe("https://t.me/+AbCdEf123456");
    expect(telegramUrl({ action: "share", message: "ቤት" }, "https://tolink.et/p/abebe")).toBe("https://t.me/share/url?url=https%3A%2F%2Ftolink.et%2Fp%2Fabebe&text=%E1%89%A4%E1%89%B5");
  });
});

describe("WhatsApp addresses", () => {
  it("builds chat, catalogue, channel, group and share links", () => {
    expect(whatsappUrl({ action: "chat", phone: "0911 234567", message: "Hi, I'm interested in the 3-bedroom in Bole" })).toBe(
      "https://wa.me/251911234567?text=Hi%2C%20I'm%20interested%20in%20the%203-bedroom%20in%20Bole",
    );
    expect(whatsappUrl({ action: "chat", phone: "+251911234567" })).toBe("https://wa.me/251911234567");
    expect(whatsappUrl({ action: "catalog", phone: "+251911234567" })).toBe("https://wa.me/c/251911234567");
    expect(whatsappUrl({ action: "channel", invite_link: "whatsapp.com/channel/0029VaAbCdEfGhIjKlMn" })).toBe("https://whatsapp.com/channel/0029VaAbCdEfGhIjKlMn");
    expect(whatsappUrl({ action: "group", invite_link: "https://chat.whatsapp.com/AbCdEfGhIj123" })).toBe("https://chat.whatsapp.com/AbCdEfGhIj123");
    expect(whatsappUrl({ action: "share", message: "Look:" }, "https://tolink.et/p/abebe")).toBe("https://wa.me/?text=Look%3A%20https%3A%2F%2Ftolink.et%2Fp%2Fabebe");
    expect(whatsappInviteUrl("https://chat.whatsapp.com/AbCdEfGhIj123", "channel")).toBeNull();
  });
});

describe("telegram and whatsapp blocks", () => {
  it("are in the catalog with per-action editor hints", () => {
    const tg = getCatalog().blocks.find((b) => b.type === "telegram")!;
    expect(tg.style).toEqual({ colour: ["brand", "theme"] });
    expect((tg.schema as { properties: Record<string, unknown> }).properties["start"]).toMatchObject({ "x-show-when": { action: ["bot"] } });
    for (const t of getCatalog().page_types) expect(t.allowed_blocks).toEqual(expect.arrayContaining(["telegram", "whatsapp"]));
  });

  it("accepts their defaults and checks each action's fields", () => {
    expect(errors(page([block("telegram", { action: "chat", label: "Telegram", username: "@abebe" })]))).toEqual([]);
    expect(errors(page([block("telegram", { action: "chat", label: "Telegram" })]))).toEqual(["username: add a username or a phone number"]);
    expect(errors(page([block("telegram", { action: "bot", label: "Bot", username: "abebe_shop" })]))).toEqual(["username: bot usernames end in bot"]);
    expect(errors(page([block("telegram", { action: "invite", label: "Join", invite_link: "https://t.me/abebe" })]))[0]).toMatch(/^invite_link: an invite link/);
    expect(errors(page([block("telegram", { action: "chat", label: "x", username: "tg://resolve?domain=abebe" })]))[0]).toMatch(/^username: a Telegram username/);
    expect(errors(page([block("whatsapp", { action: "chat", label: "WhatsApp", phone: "0115 123456" })]))).toEqual(["phone: add the country code, like +251 911 234567"]);
    expect(errors(page([block("whatsapp", { action: "channel", label: "Channel", invite_link: "https://chat.whatsapp.com/AbCdEfGhIj123" })]))[0]).toMatch(/^invite_link: a WhatsApp channel link/);
  });

  it("give the host their https links to shorten, with ?text= intact", () => {
    const doc = validate(
      page([
        block("whatsapp", { action: "chat", label: "WhatsApp", phone: "0911 234567", message: "Hi & hello" }, "b_wa"),
        block("telegram", { action: "channel", label: "Channel", username: "@addis_homes" }, "b_tg"),
        block("telegram", { action: "share", label: "Share" }, "b_share"),
      ]),
    );
    if (!doc.ok) throw new Error(JSON.stringify(doc.errors));
    expect(extractLinks(doc.doc).filter((l) => l.block_id !== "b_links" && l.block_id !== "b_cta")).toEqual([
      { key: "b_wa", url: "https://wa.me/251911234567?text=Hi%20%26%20hello", block_id: "b_wa" },
      { key: "b_tg", url: "https://t.me/addis_homes", block_id: "b_tg" },
      // Sharing the page itself is built from the page's address at render time.
    ]);
  });
});

describe("social links and contact details", () => {
  it("accept Telegram and WhatsApp profiles on their own hosts only", () => {
    const social = (network: string, url: string) => block("social", { items: [{ id: "i_one", network, url }] });
    expect(errors(page([social("telegram", "https://t.me/addis_homes")]))).toEqual([]);
    expect(errors(page([social("whatsapp", "https://wa.me/251911234567")]))).toEqual([]);
    expect(errors(page([social("telegram", "https://telegram.example.com/x")]))).toEqual(["items.0.url: a Telegram link, like https://t.me/yourchannel"]);
    expect(errors(page([social("whatsapp", "https://t.me/x")]))[0]).toMatch(/^items.0.url: a WhatsApp link/);
  });

  it("puts contact WhatsApp and Telegram in links and the vCard", () => {
    const doc = structuredClone(fixtures["business-card"]!.doc) as PageDocument;
    const contact = doc.blocks.find((b) => b.type === "contact")!;
    contact.props = { ...contact.props, whatsapp: "0911 234567", telegram: "@abebe_k" };
    const result = validate(doc);
    if (!result.ok) throw new Error(JSON.stringify(result.errors));
    const keys = extractLinks(result.doc).filter((l) => l.block_id === contact.id);
    expect(keys.map((l) => [l.key, l.url])).toEqual([
      [`${contact.id}/whatsapp`, "https://wa.me/251911234567"],
      [`${contact.id}/telegram`, "https://t.me/abebe_k"],
      [`${contact.id}/website`, contact.props["website"]],
    ]);
    const vcard = buildVCard(result.doc)!;
    expect(vcard).toContain("X-SOCIALPROFILE;TYPE=whatsapp:https://wa.me/251911234567\r\n");
    expect(vcard).toContain("X-SOCIALPROFILE;TYPE=telegram:https://t.me/abebe_k\r\n");
  });
});
