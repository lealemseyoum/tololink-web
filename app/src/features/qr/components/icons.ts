import { Barcode, Contact, FileText, Globe, Mail, MessageSquare, Phone, Wifi } from '@lucide/vue';
import type { Component } from 'vue';

import type { QrType } from '@/api/types';

/** The icon of each QR type. */
export const QR_TYPE_ICONS: Record<QrType, Component> = {
  url: Globe,
  gs1_digital_link: Barcode,
  wifi: Wifi,
  vcard: Contact,
  phone: Phone,
  sms: MessageSquare,
  email: Mail,
  text: FileText,
};
