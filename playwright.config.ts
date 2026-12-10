import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests at the three preview widths (PREVIEW_WIDTHS in packages/core/src/tokens.ts):
 * the editor (built, served by vite preview like nginx serves dist/) and published pages
 * (rendered from the fixtures, served with nginx's routes and CSP by e2e/serve-pages.mjs).
 * Run `pnpm build` first; `pnpm e2e` runs them. e2e/responsive.spec.ts also checks published
 * pages at 320, 375, 430, 768, 1024 and 1440 px and in phone landscape.
 */
const widths = { phone: 375, tablet: 768, desktop: 1280 } as const;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env["CI"]),
  retries: 0,
  reporter: process.env["CI"] ? [["list"], ["html", { open: "never" }]] : "list",
  use: { trace: "off", screenshot: "only-on-failure" },
  projects: Object.entries(widths).map(([name, width]) => ({
    name,
    use: { ...devices["Desktop Chrome"], viewport: { width, height: name === "phone" ? 740 : 900 }, hasTouch: name === "phone" },
  })),
  webServer: [
    { command: "pnpm --filter @tololink-pages/editor exec vite preview --port 4173 --strictPort", url: "http://localhost:4173/", reuseExistingServer: !process.env["CI"] },
    { command: "node e2e/serve-pages.mjs 4174", url: "http://localhost:4174/__beacons", reuseExistingServer: !process.env["CI"] },
  ],
});
