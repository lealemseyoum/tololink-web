import { quasar, transformAssetUrls } from "@quasar/vite-plugin";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // A standalone web app. It has no backend: a host app opens it with its API address, the page
  // id and a short-lived token in the URL fragment (src/hosts/http.ts).
  base: "/",
  plugins: [vue({ template: { transformAssetUrls } }), quasar()],
  test: { environment: "happy-dom" },
});
