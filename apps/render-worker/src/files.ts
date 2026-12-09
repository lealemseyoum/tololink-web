import { randomBytes } from "node:crypto";
import { mkdir, readdir, readlink, rename, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";

/**
 * Layout of the pages volume (served by host nginx under https://tolink.et/p/):
 *
 *   <root>/pages/<page_id>/<version>-<build>/index.html   one directory per render, immutable
 *   <root>/by-host/<host>/<slug> -> ../../pages/<page_id>/<version>-<build>
 *
 * Files are keyed by page id; a host/slug symlink, swapped atomically, decides what is live.
 * Rollback is a symlink change, and custom domains are just another by-host/<domain>/ entry.
 * The volume is a cache: everything in it can be rebuilt from the database.
 */
export const KEEP_RENDERS = 3;

const SAFE_SEGMENT = /^[a-z0-9][a-z0-9._-]{0,99}$/i;

function segment(name: string, value: string): string {
  if (!SAFE_SEGMENT.test(value) || value.includes("..")) throw new Error(`unsafe ${name}: ${JSON.stringify(value)}`);
  return value;
}

export interface RenderTarget {
  root: string;
  pageId: string;
  version: number;
  build: string;
  host: string;
  slug: string;
}

export function renderDir(t: RenderTarget): string {
  return join(t.root, "pages", segment("page id", t.pageId), `${t.version}-${segment("build", t.build)}`);
}

export function liveLink(root: string, host: string, slug: string): string {
  return join(root, "by-host", segment("host", host), segment("slug", slug));
}

/** Writes a render's files, then points the page's URL at them. Safe to repeat (idempotent). */
export async function publishFiles(t: RenderTarget, files: Record<string, string>): Promise<string> {
  const dir = renderDir(t);
  const tmp = `${dir}.tmp-${randomBytes(4).toString("hex")}`;
  await mkdir(tmp, { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(tmp, segment("file name", name)), content, "utf8");
  }
  await rm(dir, { recursive: true, force: true });
  await rename(tmp, dir);
  await swapLink(liveLink(t.root, t.host, t.slug), dir);
  await pruneRenders(dirname(dir), dir);
  return dir;
}

/** Takes a page offline (unpublish, block, delete). Its render directories stay until pruned. */
export async function unpublishFiles(root: string, host: string, slug: string): Promise<void> {
  await rm(liveLink(root, host, slug), { force: true });
}

async function swapLink(link: string, target: string): Promise<void> {
  await mkdir(dirname(link), { recursive: true });
  const tmp = `${link}.tmp-${randomBytes(4).toString("hex")}`;
  await symlink(relative(dirname(link), target), tmp);
  await rename(tmp, link); // rename(2) replaces the old link atomically
}

async function pruneRenders(pageDir: string, keep: string): Promise<void> {
  const entries = (await readdir(pageDir, { withFileTypes: true }))
    .filter((e) => e.isDirectory() && !e.name.includes(".tmp-"))
    .map((e) => join(pageDir, e.name));
  const byVersion = entries.sort((a, b) => versionOf(b) - versionOf(a));
  const stale = byVersion.filter((d) => d !== keep).slice(KEEP_RENDERS - 1);
  await Promise.all(stale.map((d) => rm(d, { recursive: true, force: true })));
}

function versionOf(dir: string): number {
  return Number.parseInt(dir.slice(dir.lastIndexOf("/") + 1), 10) || 0;
}

export async function currentTarget(root: string, host: string, slug: string): Promise<string | null> {
  try {
    return await readlink(liveLink(root, host, slug));
  } catch {
    return null;
  }
}
