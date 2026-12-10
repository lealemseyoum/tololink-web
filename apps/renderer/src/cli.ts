/**
 * CLI adapter for the engine (the first transport; HTTP or gRPC come later).
 *
 *   node dist/cli.js catalog
 *   node dist/cli.js template <template_id>
 *   node dist/cli.js validate < document.json
 *   node dist/cli.js links < document.json
 *   node dist/cli.js publish < publish-input.json
 *   node dist/cli.js unpublish <site> <slug>
 *   node dist/cli.js serve [--port 8090] [--host 0.0.0.0]
 *                                              the HTTP API (src/http.ts) for a host's backend
 *   node dist/cli.js fixture <name> [root]     render a fixture into a local volume
 *   node dist/cli.js fixture <name|all> <root> <site>
 *                                              publish fixtures (all: every valid one) to a site
 *                                              of PAGES_SITES, without beacons (test servers)
 *
 * Config: PAGES_ROOT (default ./out), PAGES_RENDER_BUILD (default dev),
 * PAGES_SITES as JSON, default {"local":{"base_url":"http://localhost:8080/p/"}}.
 * serve also reads PAGES_API_TOKEN (optional bearer token) and PORT / HOST.
 */
import { fixtures } from "@tololink-pages/fixtures";
import { createEngine, PublishError } from "./engine";
import { createHttpServer } from "./http";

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
    case "serve": {
      const flag = (name: string) => {
        const i = args.indexOf(`--${name}`);
        return i >= 0 ? args[i + 1] : undefined;
      };
      const port = Number(flag("port") ?? process.env["PORT"] ?? 8090);
      const host = flag("host") ?? process.env["HOST"] ?? "0.0.0.0";
      const build = process.env["PAGES_RENDER_BUILD"] ?? "dev";
      const server = createHttpServer(engine, {
        token: process.env["PAGES_API_TOKEN"] || null,
        build,
        log: (line) => console.log(line),
      });
      server.listen(port, host, () => console.log(`tololink-pages renderer ${build} listening on http://${host}:${port} (sites: ${Object.keys(sites).join(", ")})`));
      const stop = () => server.close(() => process.exit(0));
      process.on("SIGTERM", stop);
      process.on("SIGINT", stop);
      break;
    }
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
      console.error("commands: catalog | template <id> | validate | links | publish | unpublish <site> <slug> | serve [--port n] [--host h] | fixture <name|all> [root] [site]");
      process.exit(2);
  }
} catch (err) {
  if (err instanceof PublishError) {
    print({ error: err.code, message: err.message, errors: err.errors });
    process.exit(1);
  }
  throw err;
}
