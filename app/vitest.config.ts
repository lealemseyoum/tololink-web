import { fileURLToPath } from 'node:url';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    // The Pages editor is linked from ../pages: use the app's copy of each shared package.
    dedupe: ['vue', 'vue-router', 'reka-ui', '@lucide/vue', 'vue-sonner'],
  },
  test: {
    environment: 'jsdom',
    include: ['test/unit/**/*.spec.ts'],
    setupFiles: ['test/unit/setup.ts'],
  },
});
