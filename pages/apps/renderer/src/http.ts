/**
 * HTTP adapter for the engine: what a host's backend calls on an internal network (ToloLink
 * calls it from Python, see its adapters/pages_renderer.py). JSON in, JSON out, no framework.
 *
 *   GET  /healthz            {ok, build}
 *   GET  /v1/catalog         page types, templates and blocks (getCatalog)
 *   POST /v1/validate        {document}            -> {ok: true, document} | {ok: false, errors}
 *   POST /v1/extract-links   {document}            -> {links: [{key, url, block_id, item_id?}]}
 *   POST /v1/publish         PublishInput          -> {url, build, files}
 *   POST /v1/unpublish       {site, slug}          -> 204
 *
 * Errors are `{error, message, errors?}`: 400 bad_request (not JSON, wrong shape), 401
 * unauthorized, 404 not_found, 405 method_not_allowed, 413 too_large, 422 with the engine's
 * code (invalid_document, invalid_input, missing_link, unknown_site), 500 internal_error.
 *
 * Not for the public internet: it writes to the pages volume. Bind it to an internal network;
 * set a token (PAGES_API_TOKEN) to also require `Authorization: Bearer <token>`.
 */
import { timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { PublishError, type Engine, type PublishInput } from "./engine";

export interface HttpOptions {
  /** Requests must carry `Authorization: Bearer <token>` when set. */
  token?: string | null;
  /** Largest request body, bytes. Default 4 MB (a document plus a vCard photo). */
  maxBodyBytes?: number;
  /** Reported by /healthz. */
  build?: string;
  /** One line per request (method, path, status, ms). Default: none. */
  log?: (line: string) => void;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  const type = req.headers["content-type"] ?? "";
  if (!/^application\/json\b/i.test(type)) throw new HttpError(415, "unsupported_media_type", "send JSON (Content-Type: application/json)");
  const declared = Number(req.headers["content-length"] ?? 0);
  if (declared > limit) throw new HttpError(413, "too_large", `the body is over ${limit} bytes`);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new HttpError(413, "too_large", `the body is over ${limit} bytes`);
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "bad_request", "the body is not valid JSON");
  }
}

function body(value: unknown, field: string): Record<string, unknown> {
  if (!isObject(value)) throw new HttpError(400, "bad_request", "the body must be a JSON object");
  if (!(field in value)) throw new HttpError(400, "bad_request", `the body needs "${field}"`);
  return value;
}

function send(res: ServerResponse, status: number, payload?: unknown): void {
  if (payload === undefined) {
    res.writeHead(status).end();
    return;
  }
  const json = JSON.stringify(payload);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(json), "Cache-Control": "no-store" });
  res.end(json);
}

function authorized(req: IncomingMessage, token: string): boolean {
  const header = req.headers.authorization ?? "";
  const given = Buffer.from(header.startsWith("Bearer ") ? header.slice(7) : "");
  const expected = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

type Handler = (req: IncomingMessage) => Promise<[number, unknown?]>;

export function createHttpHandler(engine: Engine, options: HttpOptions = {}): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const limit = options.maxBodyBytes ?? 4 * 1024 * 1024;
  const routes: Record<string, Record<string, Handler>> = {
    "/healthz": { GET: async () => [200, { ok: true, build: options.build ?? "dev" }] },
    "/v1/catalog": { GET: async () => [200, engine.getCatalog()] },
    "/v1/validate": {
      POST: async (req) => {
        const result = engine.validate(body(await readJson(req, limit), "document")["document"]);
        return [200, result.ok ? { ok: true, document: result.doc } : { ok: false, errors: result.errors }];
      },
    },
    "/v1/extract-links": {
      POST: async (req) => [200, { links: engine.extractLinks(body(await readJson(req, limit), "document")["document"]) }],
    },
    "/v1/publish": {
      POST: async (req) => {
        const input = body(await readJson(req, limit), "document");
        for (const key of ["site", "slug", "page_id"] as const) {
          if (typeof input[key] !== "string") throw new HttpError(400, "bad_request", `"${key}" must be a string`);
        }
        if (!Number.isInteger(input["version"]) || (input["version"] as number) < 1) throw new HttpError(400, "bad_request", `"version" must be a whole number from 1`);
        return [200, await engine.publish(input as unknown as PublishInput)];
      },
    },
    "/v1/unpublish": {
      POST: async (req) => {
        const input = body(await readJson(req, limit), "slug");
        if (typeof input["site"] !== "string" || typeof input["slug"] !== "string") throw new HttpError(400, "bad_request", `"site" and "slug" must be strings`);
        await engine.unpublish({ site: input["site"], slug: input["slug"] });
        return [204];
      },
    },
  };

  return async (req, res) => {
    const started = Date.now();
    const path = new URL(req.url ?? "/", "http://renderer").pathname;
    let status = 500;
    try {
      const route = routes[path];
      if (!route) throw new HttpError(404, "not_found", `no route ${path}`);
      const handler = route[req.method ?? "GET"];
      if (!handler) {
        res.setHeader("Allow", Object.keys(route).join(", "));
        throw new HttpError(405, "method_not_allowed", `${req.method} is not allowed on ${path}`);
      }
      if (options.token && path !== "/healthz" && !authorized(req, options.token)) throw new HttpError(401, "unauthorized", "a valid bearer token is required");
      const [code, payload] = await handler(req);
      status = code;
      send(res, code, payload);
    } catch (err) {
      if (err instanceof HttpError) {
        status = err.status;
        send(res, err.status, { error: err.code, message: err.message });
      } else if (err instanceof PublishError) {
        status = 422;
        send(res, 422, { error: err.code, message: err.message, errors: err.errors });
      } else {
        status = 500;
        console.error(err);
        send(res, 500, { error: "internal_error", message: "the renderer failed; see its log" });
      }
    } finally {
      options.log?.(`${req.method} ${path} ${status} ${Date.now() - started}ms`);
    }
  };
}

export function createHttpServer(engine: Engine, options: HttpOptions = {}): Server {
  const handler = createHttpHandler(engine, options);
  const server = createServer((req, res) => void handler(req, res));
  server.requestTimeout = 30_000;
  server.headersTimeout = 10_000;
  return server;
}
