import amharic from "./pages/amharic.json" with { type: "json" };
import businessCard from "./pages/business-card.json" with { type: "json" };
import campaign from "./pages/campaign.json" with { type: "json" };
import empty from "./pages/empty.json" with { type: "json" };
import linkInBioBasic from "./pages/link-in-bio-basic.json" with { type: "json" };
import products from "./pages/products.json" with { type: "json" };
import telegramWhatsapp from "./pages/telegram-whatsapp.json" with { type: "json" };
import unknownBlock from "./pages/unknown-block.json" with { type: "json" };

/** `doc` is a PageDocument and `context` a RenderContext (types in @tololink-pages/blocks). */
export interface RawFixture {
  doc: unknown;
  context: unknown;
  /** Whether core's validate() accepts `doc`; invalid fixtures test the renderer's robustness. */
  valid: boolean;
  expect: { contains: string[]; absent: string[] };
}

export const fixtures: Record<string, RawFixture> = {
  "link-in-bio-basic": linkInBioBasic,
  amharic,
  "business-card": businessCard,
  products,
  campaign,
  "telegram-whatsapp": telegramWhatsapp,
  "unknown-block": unknownBlock,
  empty,
};
