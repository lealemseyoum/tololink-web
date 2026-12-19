/**
 * What each QR type holds and how the form edits it (pure, unit-tested).
 *
 * Website QR codes are dynamic: they hold a ToloLink short link, so the
 * destination can change after printing. Product codes are dynamic too, but the
 * link's address is made from the product's GTIN. The other types are static: their
 * `content` is encoded into the symbol itself (fields per the backend's `QrIn`).
 */
import type { QrIn, QrType } from '@/api/types';

import { gs1ValueProblem, gtinProblem } from './gs1';

export interface ContentField {
  key: string;
  label: string;
  kind?: 'text' | 'textarea' | 'email' | 'tel' | 'password' | 'date' | 'select' | 'toggle';
  options?: { label: string; value: string }[];
  required?: boolean;
  hint?: string;
  /** What is wrong with the value, or `''`. */
  check?: (value: string) => string;
}

export const QR_TYPES: { value: QrType; label: string; icon: string }[] = [
  { value: 'url', label: 'Website', icon: 'language' },
  { value: 'gs1_digital_link', label: 'Product (GS1)', icon: 'barcode' },
  { value: 'wifi', label: 'Wi-Fi', icon: 'wifi' },
  { value: 'vcard', label: 'Contact card', icon: 'contact_page' },
  { value: 'phone', label: 'Phone call', icon: 'call' },
  { value: 'sms', label: 'SMS', icon: 'sms' },
  { value: 'email', label: 'Email', icon: 'email' },
  { value: 'text', label: 'Plain text', icon: 'notes' },
];

export const QR_TYPE_LABEL = Object.fromEntries(QR_TYPES.map((t) => [t.value, t.label])) as Record<
  QrType,
  string
>;
export const QR_TYPE_ICON = Object.fromEntries(QR_TYPES.map((t) => [t.value, t.icon])) as Record<
  QrType,
  string
>;

export const CONTENT_FIELDS: Record<Exclude<QrType, 'url'>, ContentField[]> = {
  gs1_digital_link: [
    {
      key: 'gtin',
      label: 'GTIN',
      required: true,
      hint: "The 8, 12, 13 or 14 digits under the product's barcode",
      check: gtinProblem,
    },
    { key: 'lot', label: 'Batch or lot number', check: gs1ValueProblem },
    { key: 'serial', label: 'Serial number', check: gs1ValueProblem },
    { key: 'expiry', label: 'Expiry date', kind: 'date' },
  ],
  wifi: [
    { key: 'ssid', label: 'Network name (SSID)', required: true },
    {
      key: 'security',
      label: 'Security',
      kind: 'select',
      options: [
        { label: 'WPA/WPA2/WPA3', value: 'WPA' },
        { label: 'WEP', value: 'WEP' },
        { label: 'None', value: 'nopass' },
      ],
    },
    { key: 'password', label: 'Password', kind: 'password' },
    { key: 'hidden', label: 'Hidden network', kind: 'toggle' },
  ],
  vcard: [
    { key: 'first_name', label: 'First name' },
    { key: 'last_name', label: 'Last name' },
    { key: 'organization', label: 'Organization' },
    { key: 'job_title', label: 'Job title' },
    { key: 'phone', label: 'Phone', kind: 'tel' },
    { key: 'mobile', label: 'Mobile', kind: 'tel' },
    { key: 'email', label: 'Email', kind: 'email' },
    { key: 'website', label: 'Website' },
  ],
  phone: [{ key: 'number', label: 'Phone number', kind: 'tel', required: true }],
  sms: [
    { key: 'number', label: 'Phone number', kind: 'tel', required: true },
    { key: 'message', label: 'Message', kind: 'textarea' },
  ],
  email: [
    { key: 'address', label: 'Email address', kind: 'email', required: true },
    { key: 'subject', label: 'Subject' },
    { key: 'body', label: 'Body', kind: 'textarea' },
  ],
  text: [{ key: 'text', label: 'Text', kind: 'textarea', required: true }],
};

export function defaultContent(type: QrType): Record<string, string | boolean> {
  if (type === 'url') return {};
  const out: Record<string, string | boolean> = {};
  for (const f of CONTENT_FIELDS[type]) out[f.key] = f.kind === 'toggle' ? false : '';
  if (type === 'wifi') out.security = 'WPA';
  return out;
}

/** Content without empty strings (the backend treats missing and empty alike). */
export function cleanContent(content: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(content)
      .map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v] as const)
      .filter(([, v]) => v !== '' && v !== null && v !== undefined),
  );
}

export const ERROR_CORRECTION = [
  { value: 'L', label: 'L (7%)' },
  { value: 'M', label: 'M (15%)' },
  { value: 'Q', label: 'Q (25%)' },
  { value: 'H', label: 'H (30%)' },
];

export interface QrDesign {
  dark: string;
  light: string;
  errorCorrection: string;
}

/** WCAG relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return NaN;
  const n = parseInt(m[1]!, 16);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

/**
 * Contrast ratio of two colours (1 to 21). The backend asks for at least 4.5:1
 * and dark modules on a light background, so codes stay scannable.
 */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  if (Number.isNaN(la) || Number.isNaN(lb)) return NaN;
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

export const MIN_CONTRAST = 4.5;

export interface NewQrForm {
  type: QrType;
  title: string;
  /** Website codes: make a new short link, or use an existing one. */
  linkMode: 'new' | 'existing';
  destination: string;
  backHalf: string;
  linkId: number | null;
  content: Record<string, string | boolean>;
  design: QrDesign;
}

export function emptyQrForm(type: QrType = 'url'): NewQrForm {
  return {
    type,
    title: '',
    linkMode: 'new',
    destination: '',
    backHalf: '',
    linkId: null,
    content: defaultContent(type),
    design: { dark: '#000000', light: '#ffffff', errorCorrection: 'M' },
  };
}

/** Body of `POST /qr-codes`. */
export function toQrIn(form: NewQrForm, normalizeUrl: (v: string) => string): QrIn {
  const body: QrIn = {
    type: form.type,
    dark: form.design.dark,
    light: form.design.light,
    error_correction: form.design.errorCorrection,
  };
  const title = form.title.trim();
  if (title) body.title = title;
  if (form.type === 'gs1_digital_link') {
    body.content = cleanContent(form.content);
    if (form.linkMode === 'existing') {
      body.link_id = form.linkId; // the link says which product it is
    } else {
      body.link = { destination: normalizeUrl(form.destination) };
      if (title) body.link.title = title;
    }
  } else if (form.type === 'url') {
    if (form.linkMode === 'existing') {
      body.link_id = form.linkId;
    } else {
      body.link = { destination: normalizeUrl(form.destination) };
      if (form.backHalf.trim()) body.link.back_half = form.backHalf.trim();
      if (title) body.link.title = title;
    }
  } else {
    body.content = cleanContent(form.content);
  }
  return body;
}
