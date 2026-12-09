import amharic from "./pages/amharic.json" with { type: "json" };
import empty from "./pages/empty.json" with { type: "json" };
import linkInBioBasic from "./pages/link-in-bio-basic.json" with { type: "json" };
import unknownBlock from "./pages/unknown-block.json" with { type: "json" };

/** `doc` is a PageDocument and `context` a RenderContext (types in @tololink-pages/blocks). */
export interface RawFixture {
  doc: unknown;
  context: unknown;
  expect: { contains: string[]; absent: string[] };
}

export const fixtures: Record<string, RawFixture> = {
  "link-in-bio-basic": linkInBioBasic,
  amharic,
  "unknown-block": unknownBlock,
  empty,
};
