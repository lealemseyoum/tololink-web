import { hostname } from "node:os";
import { createClient } from "redis";
import { runJob, type RenderJob, type WorkerConfig } from "./jobs";

const STREAM = "pages:render";
const RESULTS = "pages:render-results";
const GROUP = "render-worker";

function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (value === undefined) throw new Error(`${name} is required`);
  return value;
}

async function main(): Promise<void> {
  const cfg: WorkerConfig = {
    root: env("PAGES_ROOT", "/srv/pages"),
    build: env("PAGES_RENDER_BUILD", "dev"),
  };
  const consumer = env("PAGES_WORKER_NAME", hostname());
  const redis = createClient({ url: env("REDIS_URL", "redis://localhost:6379/0") });
  redis.on("error", (err) => console.error("redis:", err));
  await redis.connect();
  try {
    await redis.xGroupCreate(STREAM, GROUP, "0", { MKSTREAM: true });
  } catch (err) {
    if (!String(err).includes("BUSYGROUP")) throw err;
  }
  console.log(JSON.stringify({ msg: "render-worker started", build: cfg.build, root: cfg.root }));

  // Pending entries first ("0"), then new ones (">"): a crash never loses a job.
  let cursor = "0";
  for (;;) {
    const reply = await redis.xReadGroup(GROUP, consumer, { key: STREAM, id: cursor }, { COUNT: 10, BLOCK: 5000 });
    const messages = reply?.[0]?.messages ?? [];
    if (cursor === "0" && messages.length === 0) cursor = ">";
    for (const { id, message } of messages) {
      const job = JSON.parse(String(message["job"])) as RenderJob;
      const result = await runJob(job, cfg);
      await redis.xAdd(RESULTS, "*", { result: JSON.stringify(result) });
      await redis.xAck(STREAM, GROUP, id);
      console.log(JSON.stringify({ msg: "render", ...result }));
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
