/** Renders a fixture into a local pages volume: `pnpm render-fixture link-in-bio-basic ./out` */
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { fixtures } from "@tololink-pages/fixtures";
import { runJob } from "./jobs";

const [name = "link-in-bio-basic", root = "./out"] = process.argv.slice(2);
const fx = fixtures[name];
if (!fx) throw new Error(`unknown fixture ${name}; try: ${Object.keys(fixtures).join(", ")}`);
const result = await runJob(
  {
    kind: "publish",
    job_id: "cli",
    page_id: `fixture-${name}`,
    version: 1,
    host: "localhost",
    slug: name,
    doc: fx.doc as PageDocument,
    context: fx.context as RenderContext,
  },
  { root, build: "dev" },
);
console.log(result);
