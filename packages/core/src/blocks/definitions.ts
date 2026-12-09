import { z } from "zod";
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
  props: z.object({
    name: ShortText(80),
    job_title: OptionalText(80),
    company: OptionalText(80),
    bio: OptionalText(280),
    avatar_asset_id: AssetId.nullable().optional(),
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
      website: WebUrl.optional(),
      address: OptionalText(200),
    })
    .refine((p) => Object.values(p).some((v) => v), "add at least one contact detail"),
  defaults: { phone: "+251 911 000000", email: "hello@example.com" },
  links: (props, id) => (props.website ? [{ key: `${id}/website`, url: props.website }] : []),
});

export const SOCIAL_NETWORKS = ["facebook", "instagram", "linkedin", "youtube", "tiktok", "x"] as const;

export const social = defineBlock({
  type: "social",
  version: 1,
  name: "Social links",
  description: "Icons linking to social profiles.",
  category: "links",
  icon: "share",
  props: z.object({
    items: z.array(z.object({ id: Id, network: z.enum(SOCIAL_NETWORKS), url: WebUrl })).max(12),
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
