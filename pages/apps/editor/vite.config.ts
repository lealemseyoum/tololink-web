import { quasar, transformAssetUrls } from "@quasar/vite-plugin";
import vue from "@vitejs/plugin-vue";
import { defaultClientConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // A static Vue app: `vite build` writes dist/, which nginx serves (deploy/nginx/editor.conf).
  // Build with `--base /some/path/` to serve it under a sub-path.
  base: "/",
  plugins: [vue({ template: { transformAssetUrls } }), quasar()],
  // Use the plugin's source (its "source" export), not its built dist/, so edits reload live.
  resolve: { conditions: ["source", ...defaultClientConditions] },
  define: { __PAGES_VERSION__: JSON.stringify("dev") },
  test: { environment: "happy-dom" },
});
