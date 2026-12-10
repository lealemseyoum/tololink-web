import { z } from "zod";

/**
 * WhatsApp and Telegram links. Pages only ever link to their https web addresses (wa.me,
 * t.me, whatsapp.com), never to whatsapp:// or tg:// app schemes: a web address opens the app
 * on a phone, falls back to the web on a computer, passes the page's http(s)-only link check
 * and can be shortened by the host like any other link (see extractLinks).
 *
 * Refs: https://core.telegram.org/api/links, https://faq.whatsapp.com/5913398998672934
 */

/** Ethiopia's country calling code: local numbers (09…, 07…) are read as Ethiopian. */
export const DEFAULT_COUNTRY_CODE = "251";

/**
 * A phone number as the digits of its international form (E.164 without "+"), or null.
 * Accepts "+251 911 234567", "00251911234567", "251911234567", and Ethiopian local numbers
 * "0911 234567" / "911234567" (mobile 9…, Safaricom 7…). Any other number needs its country
 * code, because a chat link can't guess it.
 */
export function internationalNumber(phone: string): string | null {
  const trimmed = phone.trim();
  if (!/^\+?[0-9][0-9 ()-]{2,24}$/.test(trimmed)) return null;
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (/^0[79]\d{8}$/.test(digits)) {
    digits = DEFAULT_COUNTRY_CODE + digits.slice(1);
  } else if (/^[79]\d{8}$/.test(digits)) {
    digits = DEFAULT_COUNTRY_CODE + digits;
  } else if (!(digits.startsWith(DEFAULT_COUNTRY_CODE) && digits.length === 12)) {
    return null;
  }
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

/** A phone number a chat link can be built from (see internationalNumber). */
export const ChatPhone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => internationalNumber(v) !== null, "add the country code, like +251 911 234567");

const TELEGRAM_HOST = String.raw`(?:https?:\/\/)?(?:www\.)?(?:t|telegram)\.me\/`;
const TELEGRAM_USERNAME = new RegExp(String.raw`^(?:@|${TELEGRAM_HOST})?([A-Za-z][A-Za-z0-9_]{3,31})\/?$`);
const TELEGRAM_INVITE = new RegExp(String.raw`^(?:${TELEGRAM_HOST})?(?:\+|joinchat\/)([A-Za-z0-9_-]{8,64})\/?$`);
/** t.me paths that are Telegram's own features, never someone's username. */
const TELEGRAM_RESERVED = new Set(["share", "joinchat", "addstickers", "addemoji", "addlist", "proxy", "socks", "login", "setlanguage", "addtheme", "confirmphone", "invoice", "contact", "boost", "giftcode", "iv", "bg", "msg", "web", "www", "s"]);

/** "@abebe", "abebe" or "https://t.me/abebe" -> "abebe"; null when it isn't a username. */
export function telegramUsername(value: string): string | null {
  const name = TELEGRAM_USERNAME.exec(value.trim())?.[1];
  if (!name || TELEGRAM_RESERVED.has(name.toLowerCase()) || name.endsWith("_") || name.includes("__")) return null;
  return name;
}

/** "https://t.me/+AbC…", "t.me/joinchat/AbC…" or "+AbC…" -> "https://t.me/+AbC…". */
export function telegramInviteUrl(value: string): string | null {
  const hash = TELEGRAM_INVITE.exec(value.trim())?.[1];
  return hash ? `https://t.me/+${hash}` : null;
}

export const TelegramUsername = z
  .string()
  .trim()
  .max(60)
  .refine((v) => telegramUsername(v) !== null, "a Telegram username like @abebe_shop (5 to 32 letters, digits or _)");

export const TelegramInvite = z
  .string()
  .trim()
  .max(120)
  .refine((v) => telegramInviteUrl(v) !== null, "an invite link like https://t.me/+AbCdEf123456");

/** Bot start parameter: up to 64 base64url characters. */
export const TelegramStart = z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/, "up to 64 letters, digits, _ or -");

const WHATSAPP_CHANNEL = /^(?:https?:\/\/)?(?:www\.)?whatsapp\.com\/channel\/([A-Za-z0-9]{10,40})\/?$/;
const WHATSAPP_GROUP = /^(?:https?:\/\/)?chat\.whatsapp\.com\/(?:invite\/)?([A-Za-z0-9]{10,40})\/?$/;

/** A WhatsApp channel (whatsapp.com/channel/…) or group invite (chat.whatsapp.com/…) as its https URL. */
export function whatsappInviteUrl(value: string, kind: "channel" | "group"): string | null {
  const v = value.trim();
  if (kind === "channel") {
    const id = WHATSAPP_CHANNEL.exec(v)?.[1];
    return id ? `https://whatsapp.com/channel/${id}` : null;
  }
  const code = WHATSAPP_GROUP.exec(v)?.[1];
  return code ? `https://chat.whatsapp.com/${code}` : null;
}

const enc = encodeURIComponent;

function withQuery(base: string, params: Record<string, string | undefined>): string {
  const query = Object.entries(params)
    .filter((e): e is [string, string] => Boolean(e[1]))
    .map(([k, v]) => `${k}=${enc(v)}`)
    .join("&");
  return query ? `${base}?${query}` : base;
}

export const TELEGRAM_ACTIONS = ["chat", "channel", "group", "bot", "invite", "share"] as const;
export type TelegramAction = (typeof TELEGRAM_ACTIONS)[number];

export interface TelegramButtonProps {
  action: TelegramAction;
  username?: string;
  phone?: string;
  message?: string;
  start?: string;
  invite_link?: string;
  share_url?: string;
}

/**
 * The t.me address for a Telegram button, or null when its fields don't make one (validate()
 * reports why). `pageUrl` is the page's own address, shared when a share button has no URL.
 */
export function telegramUrl(p: TelegramButtonProps, pageUrl?: string): string | null {
  const user = p.username ? telegramUsername(p.username) : null;
  switch (p.action) {
    case "chat": {
      if (user) return withQuery(`https://t.me/${user}`, { text: p.message });
      const phone = p.phone ? internationalNumber(p.phone) : null;
      return phone ? withQuery(`https://t.me/+${phone}`, { text: p.message }) : null;
    }
    case "channel":
    case "group":
      return user ? `https://t.me/${user}` : null;
    case "bot":
      return user ? withQuery(`https://t.me/${user}`, { start: p.start }) : null;
    case "invite":
      return p.invite_link ? telegramInviteUrl(p.invite_link) : null;
    case "share": {
      const url = p.share_url || pageUrl;
      return url ? withQuery("https://t.me/share/url", { url, text: p.message }) : null;
    }
  }
}

export const WHATSAPP_ACTIONS = ["chat", "channel", "group", "catalog", "share"] as const;
export type WhatsAppAction = (typeof WHATSAPP_ACTIONS)[number];

export interface WhatsAppButtonProps {
  action: WhatsAppAction;
  phone?: string;
  message?: string;
  invite_link?: string;
  share_url?: string;
}

/** The wa.me / whatsapp.com address for a WhatsApp button, or null (see telegramUrl). */
export function whatsappUrl(p: WhatsAppButtonProps, pageUrl?: string): string | null {
  const phone = p.phone ? internationalNumber(p.phone) : null;
  switch (p.action) {
    case "chat":
      return phone ? withQuery(`https://wa.me/${phone}`, { text: p.message }) : null;
    case "catalog":
      return phone ? `https://wa.me/c/${phone}` : null;
    case "channel":
    case "group":
      return p.invite_link ? whatsappInviteUrl(p.invite_link, p.action) : null;
    case "share": {
      const url = p.share_url || pageUrl;
      const text = [p.message, url].filter(Boolean).join(" ");
      return text ? withQuery("https://wa.me/", { text }) : null;
    }
  }
}

/** Hosts a social-links item may point to, for networks whose links are easy to get wrong. */
export const SOCIAL_HOSTS: Partial<Record<string, readonly string[]>> = {
  whatsapp: ["wa.me", "whatsapp.com", "www.whatsapp.com", "chat.whatsapp.com", "api.whatsapp.com"],
  telegram: ["t.me", "telegram.me", "www.t.me", "www.telegram.me"],
};
