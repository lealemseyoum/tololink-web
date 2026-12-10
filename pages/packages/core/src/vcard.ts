import type { PageDocument } from "./document";
import { internationalNumber, telegramUsername } from "./messaging";

interface ProfileProps {
  name: string;
  job_title?: string;
  company?: string;
  bio?: string;
}
interface ContactProps {
  phone?: string;
  office_phone?: string;
  email?: string;
  website?: string;
  address?: string;
  whatsapp?: string;
  telegram?: string;
}
interface SocialProps {
  items: { network: string; url: string }[];
}

export interface VCardPhoto {
  /** vCard 3.0 TYPE, e.g. "JPEG" or "PNG". */
  type: "JPEG" | "PNG";
  base64: string;
}

/** RFC 2426 text escaping. */
function esc(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\;");
}

/** Folds a content line at 75 octets without splitting a UTF-8 character (RFC 2425 5.8.1). */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  const limit = () => (parts.length === 0 ? 75 : 74); // continuation lines start with a space
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > limit()) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

function firstVisible<T>(doc: PageDocument, type: string): T | undefined {
  return doc.blocks.find((b) => b.type === type && b.visible)?.props as T | undefined;
}

/**
 * A vCard 3.0 for a business card page, built from its first visible profile and contact
 * blocks and its social links. Returns null when the page has no save_contact block or no name.
 */
export function buildVCard(doc: PageDocument, photo?: VCardPhoto): string | null {
  if (!doc.blocks.some((b) => b.type === "save_contact" && b.visible)) return null;
  const profile = firstVisible<ProfileProps>(doc, "profile");
  if (!profile?.name) return null;
  const contact = firstVisible<ContactProps>(doc, "contact") ?? {};
  const socials = doc.blocks.filter((b) => b.type === "social" && b.visible).flatMap((b) => (b.props as unknown as SocialProps).items);

  const name = profile.name.trim();
  const space = name.lastIndexOf(" ");
  const family = space > 0 ? name.slice(space + 1) : "";
  const given = space > 0 ? name.slice(0, space) : name;

  const lines = ["BEGIN:VCARD", "VERSION:3.0", `N:${esc(family)};${esc(given)};;;`, `FN:${esc(name)}`];
  if (profile.company) lines.push(`ORG:${esc(profile.company)}`);
  if (profile.job_title) lines.push(`TITLE:${esc(profile.job_title)}`);
  if (contact.phone) lines.push(`TEL;TYPE=CELL,VOICE:${esc(contact.phone)}`);
  if (contact.office_phone) lines.push(`TEL;TYPE=WORK,VOICE:${esc(contact.office_phone)}`);
  if (contact.email) lines.push(`EMAIL;TYPE=INTERNET:${esc(contact.email)}`);
  if (contact.website) lines.push(`URL:${contact.website}`);
  if (contact.address) lines.push(`ADR;TYPE=WORK:;;${esc(contact.address)};;;;`);
  const whatsapp = contact.whatsapp ? internationalNumber(contact.whatsapp) : null;
  if (whatsapp) lines.push(`X-SOCIALPROFILE;TYPE=whatsapp:https://wa.me/${whatsapp}`);
  const telegram = contact.telegram ? telegramUsername(contact.telegram) : null;
  if (telegram) lines.push(`X-SOCIALPROFILE;TYPE=telegram:https://t.me/${telegram}`);
  for (const s of socials) lines.push(`X-SOCIALPROFILE;TYPE=${s.network}:${s.url}`);
  if (profile.bio) lines.push(`NOTE:${esc(profile.bio)}`);
  if (photo) lines.push(`PHOTO;ENCODING=b;TYPE=${photo.type}:${photo.base64}`);
  lines.push("END:VCARD");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** A download file name from the card's name, e.g. "Abebe Kebede.vcf". */
export function vcardFileName(doc: PageDocument): string {
  const name = firstVisible<ProfileProps>(doc, "profile")?.name ?? "contact";
  const safe = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim().slice(0, 60);
  return `${safe || "contact"}.vcf`;
}
