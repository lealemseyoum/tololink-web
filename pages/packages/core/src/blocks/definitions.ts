import { z } from "zod";
import {
  ChatPhone,
  SOCIAL_HOSTS,
  TELEGRAM_ACTIONS,
  TelegramInvite,
  TelegramStart,
  TelegramUsername,
  WHATSAPP_ACTIONS,
  internationalNumber,
  telegramUrl,
  telegramUsername,
  whatsappInviteUrl,
  whatsappUrl,
} from "../messaging";
import { AssetId, Email, Id, OptionalText, Phone, ShortText, WebUrl } from "../primitives";
import { RichText, richTextLinks } from "../richtext";
import { defineBlock } from "./registry";

const ALIGN = ["start", "center"] as const;

export const profile = defineBlock({
  type: "profile",
  version: 1,
  name: "Profile",
  description: "Photo, name and a short bio; on business cards also job title and company.",
  category: "profile",
  icon: "account_circle",
  // The photo and cover come first: the editor lists fields in this order, and a profile starts with its picture.
  props: z.object({
    avatar_asset_id: AssetId.nullable().optional(),
    cover_asset_id: AssetId.nullable().optional(),
    name: ShortText(80),
    job_title: OptionalText(80),
    company: OptionalText(80),
    bio: OptionalText(280),
  }),
  defaults: { name: "Your name", bio: "A line about you" },
  responsive: { layout: ["stacked", "side_by_side"] },
});

export const heading = defineBlock({
  type: "heading",
  version: 1,
  name: "Heading",
  description: "A section title.",
  category: "content",
  icon: "title",
  props: z.object({ text: ShortText(120), level: z.union([z.literal(2), z.literal(3)]).default(2) }),
  defaults: { text: "Heading", level: 2 },
  style: { align: ALIGN },
});

export const text = defineBlock({
  type: "text",
  version: 1,
  name: "Text",
  description: "Paragraphs and lists with bold, italic and links.",
  category: "content",
  icon: "notes",
  props: z.object({ doc: RichText }),
  defaults: { doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Write something." }] }] } },
  style: { align: ALIGN },
  links: (props, id) => richTextLinks(props.doc).map((url, i) => ({ key: `${id}/t${i}`, url })),
});

export const image = defineBlock({
  type: "image",
  version: 1,
  name: "Image",
  description: "One image, optionally linked.",
  category: "content",
  icon: "image",
  props: z.object({
    asset_id: AssetId.nullable(),
    alt: z.string().trim().max(200).default(""),
    aspect: z.enum(["auto", "1:1", "4:3", "16:9"]).default("auto"),
    url: WebUrl.optional(),
  }),
  defaults: { asset_id: null, alt: "", aspect: "auto" },
  responsive: { aspect: ["auto", "1:1", "4:3", "16:9"] },
  links: (props, id) => (props.url ? [{ key: id, url: props.url }] : []),
});

export const button = defineBlock({
  type: "button",
  version: 1,
  name: "Button",
  description: "A call-to-action button.",
  category: "links",
  icon: "smart_button",
  props: z.object({ label: ShortText(60), url: WebUrl }),
  defaults: { label: "Visit my website", url: "https://example.com/" },
  links: (props, id) => [{ key: id, url: props.url }],
});

const LinkItem = z.object({
  id: Id,
  label: ShortText(60),
  description: OptionalText(120),
  url: WebUrl,
  visible: z.boolean().default(true),
});

export const link_list = defineBlock({
  type: "link_list",
  version: 1,
  name: "Links",
  description: "A list of link buttons.",
  category: "links",
  icon: "link",
  props: z.object({ items: z.array(LinkItem).max(50) }),
  defaults: { items: [{ id: "i_first", label: "My first link", url: "https://example.com/", visible: true }] },
  itemsKey: "items",
  links: (props, id) =>
    props.items.filter((i) => i.visible).map((i) => ({ key: `${id}/${i.id}`, url: i.url, item_id: i.id })),
});

export const contact = defineBlock({
  type: "contact",
  version: 1,
  name: "Contact",
  description: "Phone, email, website and address.",
  category: "contact",
  icon: "contact_phone",
  props: z
    .object({
      phone: Phone.optional(),
      office_phone: Phone.optional(),
      email: Email.optional(),
      whatsapp: ChatPhone.optional().meta({ description: "WhatsApp number; 09… numbers are read as Ethiopian" }),
      telegram: TelegramUsername.optional().meta({ description: "Telegram username, like @abebe_shop" }),
      website: WebUrl.optional(),
      address: OptionalText(200),
    })
    .refine((p) => Object.values(p).some((v) => v), "add at least one contact detail"),
  defaults: { phone: "+251 911 000000", email: "hello@example.com" },
  links: (props, id) => [
    ...(props.whatsapp ? [{ key: `${id}/whatsapp`, url: `https://wa.me/${internationalNumber(props.whatsapp)}` }] : []),
    ...(props.telegram ? [{ key: `${id}/telegram`, url: `https://t.me/${telegramUsername(props.telegram)}` }] : []),
    ...(props.website ? [{ key: `${id}/website`, url: props.website }] : []),
  ],
});

export const SOCIAL_NETWORKS = ["facebook", "instagram", "linkedin", "youtube", "tiktok", "x", "telegram", "whatsapp"] as const;

const SocialItem = z
  .object({ id: Id, network: z.enum(SOCIAL_NETWORKS), url: WebUrl })
  .superRefine((item, ctx) => {
    const hosts = SOCIAL_HOSTS[item.network];
    if (!hosts) return;
    const host = new URL(item.url).hostname.toLowerCase();
    if (!hosts.includes(host)) {
      const example = item.network === "telegram" ? "https://t.me/yourchannel" : "https://wa.me/251911234567";
      ctx.addIssue({ code: "custom", path: ["url"], message: `a ${item.network === "telegram" ? "Telegram" : "WhatsApp"} link, like ${example}` });
    }
  });

export const social = defineBlock({
  type: "social",
  version: 1,
  name: "Social links",
  description: "Icons linking to social profiles.",
  category: "links",
  icon: "share",
  props: z.object({
    items: z.array(SocialItem).max(12),
  }),
  defaults: { items: [{ id: "i_instagram", network: "instagram", url: "https://instagram.com/" }] },
  itemsKey: "items",
  links: (props, id) => props.items.map((i) => ({ key: `${id}/${i.id}`, url: i.url, item_id: i.id })),
});

export const divider = defineBlock({
  type: "divider",
  version: 1,
  name: "Divider",
  description: "A line or empty space between blocks.",
  category: "layout",
  icon: "horizontal_rule",
  props: z.object({ kind: z.enum(["line", "space"]).default("line") }),
  defaults: { kind: "line" },
});

export const save_contact = defineBlock({
  type: "save_contact",
  version: 1,
  name: "Save contact",
  description: "Downloads a contact card (.vcf) built from the page's profile and contact blocks.",
  category: "actions",
  icon: "person_add",
  props: z.object({ label: ShortText(40) }),
  defaults: { label: "Save contact" },
});

export const share = defineBlock({
  type: "share",
  version: 1,
  name: "Share",
  description: "Opens the phone's share sheet, or copies the page address.",
  category: "actions",
  icon: "ios_share",
  props: z.object({ label: ShortText(40) }),
  defaults: { label: "Share" },
});

const ColumnsWide = ["1", "2", "3"] as const;

export const hero = defineBlock({
  type: "hero",
  version: 1,
  name: "Hero",
  description: "A big headline with supporting text, an image and a call to action.",
  category: "profile",
  icon: "campaign",
  props: z
    .object({
      tagline: OptionalText(60),
      headline: ShortText(120),
      text: OptionalText(300),
      asset_id: AssetId.nullable().optional(),
      alt: z.string().trim().max(200).default(""),
      cta_label: OptionalText(60),
      cta_url: WebUrl.optional(),
    })
    .refine((p) => Boolean(p.cta_label) === Boolean(p.cta_url), { message: "add both a button label and its link, or neither", path: ["cta_url"] }),
  defaults: { headline: "Something new is here", text: "One or two lines on what it is and why it matters.", alt: "", cta_label: "Learn more", cta_url: "https://example.com/" },
  // Wider screens can put the image beside the text.
  responsive: { layout: ["stacked", "image_start", "image_end"] },
  style: { align: ALIGN },
  links: (props, id) => (props.cta_url ? [{ key: id, url: props.cta_url }] : []),
});

const ProductItem = z.object({
  id: Id,
  name: ShortText(80),
  description: OptionalText(300),
  asset_id: AssetId.nullable().optional(),
  price: OptionalText(20),
  price_label: OptionalText(20),
  category: OptionalText(40),
  cta_label: OptionalText(40),
  cta_url: WebUrl.optional(),
  visible: z.boolean().default(true),
});

export const product_service = defineBlock({
  type: "product_service",
  version: 1,
  name: "Products and services",
  description: "Cards with a photo, description, optional price and a button. One column on phones, two or three on wider screens.",
  category: "content",
  icon: "storefront",
  props: z.object({ items: z.array(ProductItem).min(1).max(60) }),
  defaults: {
    items: [
      { id: "i_first", name: "First product", description: "What it is and who it's for.", price: "500", price_label: "ETB", cta_label: "Order", cta_url: "https://example.com/", visible: true },
      { id: "i_second", name: "A service", description: "What you do and how to book it.", price_label: "From ETB 1,000", visible: true },
    ],
  },
  itemsKey: "items",
  responsive: { columns: ColumnsWide },
  links: (props, id) =>
    props.items.filter((i) => i.visible && i.cta_url).map((i) => ({ key: `${id}/${i.id}`, url: i.cta_url!, item_id: i.id })),
});

export const gallery = defineBlock({
  type: "gallery",
  version: 1,
  name: "Gallery",
  description: "A grid of photos. Two columns on phones, more on wider screens.",
  category: "content",
  icon: "photo_library",
  props: z.object({
    aspect: z.enum(["1:1", "4:3", "16:9"]).default("1:1"),
    items: z
      .array(z.object({ id: Id, asset_id: AssetId.nullable(), alt: z.string().trim().max(200).default(""), caption: OptionalText(120) }))
      .min(1)
      .max(24),
  }),
  defaults: { aspect: "1:1", items: [{ id: "i_one", asset_id: null, alt: "" }, { id: "i_two", asset_id: null, alt: "" }] },
  itemsKey: "items",
  responsive: { columns: ["2", "3", "4"] },
});

export const features = defineBlock({
  type: "features",
  version: 1,
  name: "Highlights",
  description: "Short points side by side, such as features, benefits or what's included.",
  category: "content",
  icon: "view_module",
  props: z.object({
    items: z.array(z.object({ id: Id, title: ShortText(60), text: OptionalText(200) })).min(1).max(12),
  }),
  defaults: {
    items: [
      { id: "i_one", title: "Fast", text: "Why this matters to your customer." },
      { id: "i_two", title: "Local", text: "Another reason to choose you." },
      { id: "i_three", title: "Trusted", text: "Proof, a guarantee or a result." },
    ],
  },
  itemsKey: "items",
  responsive: { columns: ColumnsWide },
  style: { align: ALIGN },
});

/** A map search for an address; no embedded map, so pages stay light. */
export function mapSearchUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export const location = defineBlock({
  type: "location",
  version: 1,
  name: "Location",
  description: "Your address with a link that opens it in a maps app.",
  category: "contact",
  icon: "place",
  props: z.object({
    title: OptionalText(60),
    address: ShortText(200),
    hours: OptionalText(120),
    map_url: WebUrl.optional(),
    link_label: ShortText(40).default("Open in maps"),
  }),
  defaults: { title: "Visit us", address: "Bole Road, Addis Ababa", link_label: "Open in maps" },
  links: (props, id) => [{ key: id, url: props.map_url ?? mapSearchUrl(props.address) }],
});

/** Shows an editor field only for some values of another field (see the editor plugin's BlockForm.vue). */
const showFor = (actions: readonly string[], description: string) => ({ description, "x-show-when": { action: actions } });

/** Brand colours (WhatsApp green, Telegram blue) or the page's own button style. */
const MESSAGING_STYLE = { colour: ["brand", "theme"] } as const;

export const telegram = defineBlock({
  type: "telegram",
  version: 1,
  name: "Telegram button",
  description: "A big button that opens a Telegram chat, channel, group, bot or invite, or shares a link on Telegram.",
  category: "links",
  icon: "send",
  props: z
    .object({
      action: z.enum(TELEGRAM_ACTIONS).default("chat"),
      label: ShortText(60),
      username: TelegramUsername.optional().meta(showFor(["chat", "channel", "group", "bot"], "Username of the person, channel, public group or bot, like @abebe_shop")),
      phone: ChatPhone.optional().meta(showFor(["chat"], "Or a phone number with a Telegram account, if there's no username")),
      message: OptionalText(500).meta(showFor(["chat", "share"], "Text that's typed in for the visitor, ready to send")),
      start: TelegramStart.optional().meta(showFor(["bot"], "Start parameter the bot receives, e.g. a campaign code")),
      invite_link: TelegramInvite.optional().meta(showFor(["invite"], "Invite link of a private group or channel, like https://t.me/+AbCdEf123456")),
      share_url: WebUrl.optional().meta(showFor(["share"], "Link to share; this page's address if empty")),
    })
    .superRefine((p, ctx) => {
      const need = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (p.action === "chat" && !p.username && !p.phone) need("username", "add a username or a phone number");
      if (["channel", "group", "bot"].includes(p.action) && !p.username) need("username", `add the ${p.action}'s username`);
      if (p.action === "bot" && p.username && !/bot$/i.test(telegramUsername(p.username) ?? "")) need("username", "bot usernames end in bot");
      if (p.action === "invite" && !p.invite_link) need("invite_link", "add the invite link");
    }),
  defaults: { action: "chat", label: "Message us on Telegram", username: "@your_username" },
  style: MESSAGING_STYLE,
  // A share button without its own URL shares the page itself: built at render time from the
  // page's address, so it isn't an outbound link here.
  links: (props, id) => {
    const url = props.action === "share" && !props.share_url ? null : telegramUrl(props);
    return url ? [{ key: id, url }] : [];
  },
});

export const whatsapp = defineBlock({
  type: "whatsapp",
  version: 1,
  name: "WhatsApp button",
  description: "A big button that opens a WhatsApp chat (with a ready-typed message), channel, group or catalogue, or shares a link.",
  category: "links",
  icon: "chat",
  props: z
    .object({
      action: z.enum(WHATSAPP_ACTIONS).default("chat"),
      label: ShortText(60),
      phone: ChatPhone.optional().meta(showFor(["chat", "catalog"], "WhatsApp number; 09… numbers are read as Ethiopian")),
      message: OptionalText(500).meta(showFor(["chat", "share"], "Text that's typed in for the visitor, ready to send")),
      invite_link: z
        .string()
        .trim()
        .max(120)
        .optional()
        .meta(showFor(["channel", "group"], "Channel link (whatsapp.com/channel/…) or group invite link (chat.whatsapp.com/…)")),
      share_url: WebUrl.optional().meta(showFor(["share"], "Link to share; this page's address if empty")),
    })
    .superRefine((p, ctx) => {
      if ((p.action === "chat" || p.action === "catalog") && !p.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "add the WhatsApp number" });
      if (p.action === "channel" || p.action === "group") {
        if (!p.invite_link) ctx.addIssue({ code: "custom", path: ["invite_link"], message: `add the ${p.action} link` });
        else if (!whatsappInviteUrl(p.invite_link, p.action)) {
          const example = p.action === "channel" ? "https://whatsapp.com/channel/0029Va…" : "https://chat.whatsapp.com/AbC…";
          ctx.addIssue({ code: "custom", path: ["invite_link"], message: `a WhatsApp ${p.action} link, like ${example}` });
        }
      }
    }),
  defaults: { action: "chat", label: "Chat on WhatsApp", phone: "+251 911 000000", message: "Hi! I found you on your page." },
  style: MESSAGING_STYLE,
  links: (props, id) => {
    const url = props.action === "share" && !props.share_url ? null : whatsappUrl(props);
    return url ? [{ key: id, url }] : [];
  },
});
