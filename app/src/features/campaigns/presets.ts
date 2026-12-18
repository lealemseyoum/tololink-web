/** The "start with…" cards on the Campaigns landing: each opens the create dialog filled in. */
import {
  CalendarDays,
  Handshake,
  Printer,
  Rocket,
  Share2,
  Tag,
  type LucideIcon,
} from '@lucide/vue';

export interface CampaignPreset {
  key: string;
  title: string;
  text: string;
  icon: LucideIcon;
  /** What the create dialog starts with. */
  name: string;
  description: string;
}

export const CAMPAIGN_PRESETS: CampaignPreset[] = [
  {
    key: 'launch',
    title: 'Product launch',
    text: 'Put every link, QR code and page for a launch in one place.',
    icon: Rocket,
    name: 'Product launch',
    description: 'Everything we share for the launch.',
  },
  {
    key: 'sale',
    title: 'Sale or promotion',
    text: 'See which offer link or poster brings people in.',
    icon: Tag,
    name: 'Holiday sale',
    description: 'Offers and posters for the sale.',
  },
  {
    key: 'event',
    title: 'Event',
    text: 'Track invitations, tickets and the event page together.',
    icon: CalendarDays,
    name: 'Event',
    description: 'Invitations, tickets and the event page.',
  },
  {
    key: 'print',
    title: 'Print and posters',
    text: 'Compare the QR codes on flyers, posters and packaging.',
    icon: Printer,
    name: 'Print campaign',
    description: 'QR codes on flyers, posters and packaging.',
  },
  {
    key: 'social',
    title: 'Social media push',
    text: 'One link per channel, and a clear winner at the end.',
    icon: Share2,
    name: 'Social media push',
    description: 'One tracked link for each channel.',
  },
  {
    key: 'partners',
    title: 'Partners and influencers',
    text: 'Give each partner their own link and see who delivers.',
    icon: Handshake,
    name: 'Partner campaign',
    description: 'A tracked link for each partner.',
  },
];

export const presetByKey = (key: unknown): CampaignPreset | undefined =>
  CAMPAIGN_PRESETS.find((p) => p.key === key);
