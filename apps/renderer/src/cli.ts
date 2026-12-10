/**
 * CLI adapter for the engine (the first transport; HTTP or gRPC come later).
 *
 *   node dist/cli.js catalog
 *   node dist/cli.js template <template_id>
 *   node dist/cli.js validate < document.json
 *   node dist/cli.js links < document.json
 *   node dist/cli.js publish < publish-input.json
 *   node dist/cli.js unpublish <site> <slug>
 *   node dist/cli.js fixture <name> [root]     render a fixture into a local volume
 *   node dist/cli.js fixture <name|all> <root> <site>
 *                                              publish fixtures (all: every valid one) to a site
 *                                              of PAGES_SITES, without beacons (test servers)
 *
 * Config: PAGES_ROOT (default ./out), PAGES_RENDER_BUILD (default dev),
 * PAGES_SITES as JSON, default {"local":{"base_url":"http://localhost:8080/p/"}}.
 */
import { fixtures } from "@tololink-pages/fixtures";
import { createEngine, PublishError } from "./engine";

async function stdinJson(): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

const sites = JSON.parse(process.env["PAGES_SITES"] ?? '{"local":{"base_url":"http://localhost:8080/p/"}}');
const engine = createEngine({
  root: process.env["PAGES_ROOT"] ?? "./out",
  build: process.env["PAGES_RENDER_BUILD"] ?? "dev",
  sites,
});

const [command, ...args] = process.argv.slice(2);
const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));

try {
  switch (command) {
    case "catalog":
      print(engine.getCatalog());
      break;
    case "template":
      print(engine.createFromTemplate(args[0] ?? ""));
      break;
    case "validate":
      print(engine.validate(await stdinJson()));
      break;
    case "links":
      print(engine.extractLinks(await stdinJson()));
      break;
    case "publish":
      print(await engine.publish((await stdinJson()) as Parameters<typeof engine.publish>[0]));
      break;
    case "unpublish":
      await engine.unpublish({ site: args[0] ?? "", slug: args[1] ?? "" });
      print({ ok: true });
      break;
    case "fixture": {
      const [name = "link-in-bio-basic", root = "./out", site] = args;
      const names = name === "all" ? Object.keys(fixtures).filter((n) => fixtures[n]!.valid) : [name];
      for (const n of names) {
        if (!fixtures[n]) throw new Error(`unknown fixture ${n}; try: all, ${Object.keys(fixtures).join(", ")}`);
      }
      // Without a site: the "local" site of `docker compose up` on this machine. With one: a site
      // from PAGES_SITES, so links and the stylesheet point at that server, and no beacons.
      const target = site
        ? createEngine({ root, build: process.env["PAGES_RENDER_BUILD"] ?? "dev", sites })
        : createEngine({ root, build: "dev", sites: { local: { base_url: "http://localhost:8080/p/" } } });
      for (const n of names) {
        const fx = fixtures[n]!;
        const ctx = fx.context as { links: Record<string, string>; assets: Record<string, string>; beaconUrl: string | null; branding: boolean };
        print(
          await target.publish({
            site: site ?? "local",
            slug: n,
            page_id: `fixture-${n}`,
            version: 1,
            document: fx.doc,
            links: ctx.links,
            assets: ctx.assets,
            options: { beacon_url: site ? null : ctx.beaconUrl, branding: ctx.branding },
          }),
        );
      }
      break;
    }
    default:
      console.error("commands: catalog | template <id> | validate | links | publish | unpublish <site> <slug> | fixture <name|all> [root] [site]");
      process.exit(2);
  }
} catch (err) {
  if (err instanceof PublishError) {
    print({ error: err.code, message: err.message, errors: err.errors });
    process.exit(1);
  }
  throw err;
}
