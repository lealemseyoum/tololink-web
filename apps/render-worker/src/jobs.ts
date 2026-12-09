import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { publishFiles, unpublishFiles } from "./files";
import { renderPageHtml } from "./html";

/** Message on the Redis Stream pages:render (field "job", JSON), written by tololink's pages module. */
export type RenderJob =
  | {
      kind: "publish";
      job_id: string;
      page_id: string;
      version: number;
      host: string;
      slug: string;
      doc: PageDocument;
      context: RenderContext;
      /** Business card pages: the vCard text, built by the backend. */
      vcard?: string | null;
    }
  | { kind: "unpublish"; job_id: string; page_id: string; host: string; slug: string };

/** Reply on pages:render-results; the backend moves the page to published or failed. */
export interface RenderResult {
  job_id: string;
  page_id: string;
  ok: boolean;
  build: string;
  error?: string;
}

export interface WorkerConfig {
  root: string;
  /** Identifies the renderer code; pages built by an older build are re-rendered. */
  build: string;
}

export async function runJob(job: RenderJob, cfg: WorkerConfig): Promise<RenderResult> {
  const base = { job_id: job.job_id, page_id: job.page_id, build: cfg.build };
  try {
    if (job.kind === "unpublish") {
      await unpublishFiles(cfg.root, job.host, job.slug);
    } else {
      const html = await renderPageHtml(job.doc, job.context, { pageId: job.page_id, version: job.version });
      const files: Record<string, string> = { "index.html": html };
      if (job.vcard) files["contact.vcf"] = job.vcard;
      await publishFiles(
        { root: cfg.root, pageId: job.page_id, version: job.version, build: cfg.build, host: job.host, slug: job.slug },
        files,
      );
    }
    return { ...base, ok: true };
  } catch (err) {
    return { ...base, ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
