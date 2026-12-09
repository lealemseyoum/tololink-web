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

const engine = createEngine({
  root: process.env["PAGES_ROOT"] ?? "./out",
  build: process.env["PAGES_RENDER_BUILD"] ?? "dev",
  sites: JSON.parse(process.env["PAGES_SITES"] ?? '{"local":{"base_url":"http://localhost:8080/p/"}}'),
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
      const name = args[0] ?? "link-in-bio-basic";
      const fx = fixtures[name];
      if (!fx) throw new Error(`unknown fixture ${name}; try: ${Object.keys(fixtures).join(", ")}`);
      const ctx = fx.context as { links: Record<string, string>; assets: Record<string, string>; beaconUrl: string | null; branding: boolean };
      const local = createEngine({
        root: args[1] ?? "./out",
        build: "dev",
        sites: { local: { base_url: "http://localhost:8080/p/" } },
      });
      print(
        await local.publish({
          site: "local",
          slug: name,
          page_id: `fixture-${name}`,
          version: 1,
          document: fx.doc,
          links: ctx.links,
          assets: ctx.assets,
          options: { beacon_url: ctx.beaconUrl, branding: ctx.branding },
        }),
      );
      break;
    }
    default:
      console.error("commands: catalog | template <id> | validate | links | publish | unpublish <site> <slug> | fixture <name> [root]");
      process.exit(2);
  }
} catch (err) {
  if (err instanceof PublishError) {
    print({ error: err.code, message: err.message, errors: err.errors });
    process.exit(1);
  }
  throw err;
}
