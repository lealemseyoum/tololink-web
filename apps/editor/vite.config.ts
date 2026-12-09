import { quasar, transformAssetUrls } from "@quasar/vite-plugin";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // A static Vue app: `vite build` writes dist/, which nginx serves (deploy/nginx/editor.conf).
  // Build with `--base /some/path/` to serve it under a sub-path.
  base: "/",
  plugins: [vue({ template: { transformAssetUrls } }), quasar()],
  test: { environment: "happy-dom" },
});
