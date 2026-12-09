import { quasar, transformAssetUrls } from "@quasar/vite-plugin";
import vue from "@vitejs/plugin-vue";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Served by host nginx at https://app.tololink.com/pages/, next to the dashboard,
  // so authkit's session cookie and CSRF origin check work unchanged.
  base: "/pages/",
  plugins: [vue({ template: { transformAssetUrls } }), quasar()],
  build: {
    rollupOptions: {
      input: { main: resolve(import.meta.dirname, "index.html"), preview: resolve(import.meta.dirname, "preview.html") },
    },
  },
  // The preview iframe is sandboxed without allow-same-origin (opaque origin), so it loads its
  // module script and CSS with CORS. These are public static files: production nginx sends
  // `Access-Control-Allow-Origin: *` for /pages/assets/ (see README).
  server: {
    headers: { "Access-Control-Allow-Origin": "*" },
    // Local development: the tololink API on :8000.
    proxy: { "/api": "http://localhost:8000" },
  },
  preview: { headers: { "Access-Control-Allow-Origin": "*" } },
  test: { environment: "happy-dom" },
});
