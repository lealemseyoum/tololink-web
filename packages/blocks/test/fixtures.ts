import { fixtures as raw } from "@tololink-pages/fixtures";
import type { PageDocument, RenderContext } from "../src/types";

export interface Fixture {
  doc: PageDocument;
  context: RenderContext;
  expect: { contains: string[]; absent: string[] };
}

export const fixtures = raw as Record<string, Fixture>;
