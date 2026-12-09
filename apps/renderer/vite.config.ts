import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [vue()],
  // Bundle the workspace's .vue files into the worker; keep real npm packages external.
  ssr: { noExternal: ["@tololink-pages/blocks", "@tololink-pages/core", "@tololink-pages/fixtures"] },
  build: {
    target: "node22",
    sourcemap: true,
    rollupOptions: { input: { index: "src/index.ts", cli: "src/cli.ts" } },
  },
});
