import type { PageDocument } from "@tololink-pages/core";
import type { EditorHost, EditorSession, PublishOutcome, UploadedAsset } from "../host";

/**
 * The editor's HTTP host: a small API the host app implements (see docs/editor-host-api.md).
 * The host opens the editor as
 *
 *   https://<editor>/#api=<base url>&page=<page id>&token=<short-lived token>
 *
 * Values travel in the fragment so they never reach the editor's web server or its logs.
 * Every call sends `Authorization: Bearer <token>`; the host decides what the token allows.
 */
export interface HttpHostConfig {
  api: string;
  page: string;
  token: string;
  fetch?: typeof fetch;
}

export class HostApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function httpHostConfigFromLocation(location: Pick<Location, "hash">): HttpHostConfig | null {
  const params = new URLSearchParams(location.hash.replace(/^#/, ""));
  const api = params.get("api");
  const page = params.get("page");
  const token = params.get("token");
  if (!api || !page || !token) return null;
  const url = new URL(api);
  if (url.protocol !== "https:" && url.hostname !== "localhost") throw new Error("the host API must use https");
  return { api: api.replace(/\/+$/, ""), page, token };
}

export function createHttpHost(config: HttpHostConfig): EditorHost {
  const doFetch = config.fetch ?? globalThis.fetch.bind(globalThis);
  const base = `${config.api}/pages/${encodeURIComponent(config.page)}`;

  async function call<T>(method: string, url: string, body?: BodyInit, json = true): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${config.token}` };
    if (json && body !== undefined) headers["Content-Type"] = "application/json";
    const response = await doFetch(url, { method, headers, ...(body !== undefined ? { body } : {}) });
    const text = await response.text();
    const data = text ? (JSON.parse(text) as unknown) : null;
    if (!response.ok) {
      const message = (data as { message?: unknown } | null)?.message;
      throw new HostApiError(response.status, typeof message === "string" ? message : `request failed (${response.status})`);
    }
    return data as T;
  }

  const host: EditorHost = {
    load: () => call<EditorSession>("GET", `${base}/editor-session`),
    async save(document: PageDocument) {
      await call("PUT", `${base}/draft`, JSON.stringify({ document }));
    },
    publish: (document: PageDocument) => call<PublishOutcome>("POST", `${base}/publish`, JSON.stringify({ document })),
    upload(file: File) {
      const form = new FormData();
      form.append("file", file);
      return call<UploadedAsset>("POST", `${base}/assets`, form, false);
    },
  };
  return host;
}
