import {
  ArrowDown, ArrowUp, Check, CircleAlert, CircleCheck, CircleHelp, CloudCheck, CloudOff, Copy, EllipsisVertical,
  FileText, GripVertical, Image as ImageIcon, Images, Link as LinkIcon, LayoutGrid, Megaphone, MessageCircle,
  Minus, Phone, MapPin, Send, Share2, Store, Type, UserCircle, UserPlus, Share, MousePointerClick, TriangleAlert,
  Layers, IdCard,
} from "@lucide/vue";
import type { Component } from "vue";

/**
 * Icons by the Material names that the block and page-type catalogue (packages/core) uses, so the
 * catalogue stays free of any icon library. Unknown names show a question mark.
 */
const ICONS: Record<string, Component> = {
  account_circle: UserCircle,
  badge: IdCard,
  campaign: Megaphone,
  chat: MessageCircle,
  contact_phone: Phone,
  horizontal_rule: Minus,
  image: ImageIcon,
  ios_share: Share,
  link: LinkIcon,
  notes: FileText,
  person_add: UserPlus,
  photo_library: Images,
  place: MapPin,
  send: Send,
  share: Share2,
  smart_button: MousePointerClick,
  storefront: Store,
  title: Type,
  view_module: LayoutGrid,
  web: Layers,
  warning: TriangleAlert,
  content_copy: Copy,
  check: Check,
  error: CircleAlert,
  done: CircleCheck,
  cloud_done: CloudCheck,
  cloud_off: CloudOff,
  arrow_up: ArrowUp,
  arrow_down: ArrowDown,
  more: EllipsisVertical,
  drag: GripVertical,
};

export function iconFor(name: string | undefined): Component {
  return (name && ICONS[name]) || CircleHelp;
}
