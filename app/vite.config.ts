import { fileURLToPath } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import { quasar, transformAssetUrls } from '@quasar/vite-plugin';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import checker from 'vite-plugin-checker';

/** Shared with the Pages editor plugin (its peer dependencies): one copy each. */
const PAGES_SHARED_DEPS = ['vue', 'vue-router', 'quasar', '@quasar/extras'];

/**
 * Where `vite` sends `/api` requests. The dashboard and the API share one origin in production
 * (app.tololink.com); in development the dev server proxies to a local backend. Run the backend
 * with `AUTH_BASE_URL=http://localhost:9000 AUTH_COOKIE_SECURE=false` so its CSRF origin check
 * and session cookie match the dev server.
 */
const API_TARGET = process.env.TOLOLINK_API_URL ?? 'http://localhost:8000';

export default defineConfig({
  plugins: [
    vue({ template: { transformAssetUrls } }),
    // Quasar stays only for the Pages editor plugin until it is ported (see README).
    quasar({ sassVariables: false }),
    tailwindcss(),
    // Type and lint errors show as an overlay in dev. End-to-end tests turn it off
    // (TOLOLINK_E2E=1): CI checks types and lint in their own steps.
    ...(process.env.TOLOLINK_E2E
      ? []
      : [
          checker({
            vueTsc: true,
            eslint: {
              lintCommand: 'eslint -c ./eslint.config.js "./src*/**/*.{ts,js,mjs,cjs,vue}"',
              useFlatConfig: true,
            },
          }),
        ]),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    dedupe: PAGES_SHARED_DEPS,
  },
  server: {
    port: 9000,
    strictPort: false,
    proxy: { '/api': { target: API_TARGET, changeOrigin: false } },
  },
  build: { outDir: 'dist/spa', emptyOutDir: true },
});
