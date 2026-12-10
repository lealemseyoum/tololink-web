import { expect, test } from "@playwright/test";

/**
 * Every published page type at the representative viewport widths, portrait and landscape.
 * One HTML document per page; only CSS adapts it. Runs once (in the desktop project) and
 * resizes the viewport itself.
 */
const BASE = "http://localhost:4174/p/";
const PAGES = ["link-in-bio-basic", "business-card", "products", "campaign", "amharic", "telegram-whatsapp"];
const VIEWPORTS = [
  { width: 320, height: 640 },
  { width: 375, height: 740 },
  { width: 430, height: 900 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 844, height: 390 }, // phone in landscape
];

/** Grid columns expected for a grid's wide-N setting at a given column width (pages.css, section 7). */
function expectedColumns(wide: number, columnWidth: number, gallery: boolean): number {
  const at = gallery ? [2, 3, 4] : [1, 2, 3];
  const byWidth = columnWidth >= 768 ? 2 : columnWidth >= 480 ? 1 : 0;
  return Math.min(at[byWidth]!, Math.max(wide, gallery ? 2 : 1));
}

// These tests set their own viewport sizes, so they run in one project only.
test.beforeEach(({}, info) => test.skip(info.project.name !== "desktop", "sets its own viewport sizes"));

test.describe("responsive layout", () => {
  for (const slug of PAGES) {
    test(`${slug} at every width`, async ({ page }) => {
      await page.goto(BASE + slug);
      await page.evaluate(() => document.fonts.ready);
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        const at = `${slug} at ${viewport.width}x${viewport.height}`;
        const report = await page.evaluate(() => {
          const root = document.documentElement;
          const main = document.querySelector(".pages-root__main")!;
          const mainBox = main.getBoundingClientRect();
          const boxes = (selector: string) => [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect());
          // Text that overflows its own box horizontally (clipped or spilling out).
          const clipped = [...document.querySelectorAll(".pages-root *")]
            .filter((el) => el.children.length === 0 && (el.textContent ?? "").trim() && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
            .map((el) => el.className || el.tagName);
          return {
            overflow: root.scrollWidth - window.innerWidth,
            mainWidth: mainBox.width,
            mainLeft: mainBox.left,
            mainRight: window.innerWidth - mainBox.right,
            images: boxes(".pages-root img").map((b) => ({ left: b.left, right: b.right, width: b.width })),
            targets: [...document.querySelectorAll<HTMLElement>(".pages-root a, .pages-root button")]
              .filter((el) => !el.closest(".tp-text, .tp-branding")) // inline links in running text are exempt (WCAG 2.5.8)
              .map((el) => ({ text: el.textContent?.trim(), height: el.getBoundingClientRect().height })),
            fontSize: parseFloat(getComputedStyle(document.querySelector(".pages-root")!).fontSize),
            smallText: [...document.querySelectorAll(".pages-root p, .pages-root li, .pages-root a")]
              .map((el) => parseFloat(getComputedStyle(el).fontSize))
              .filter((size) => size < 12),
            grids: [...document.querySelectorAll<HTMLElement>(".tp-grid")].map((el) => ({
              columns: getComputedStyle(el).gridTemplateColumns.split(" ").length,
              wide: Number(/tp-grid--wide-(\d)/.exec(el.className)?.[1] ?? 1),
              gallery: el.classList.contains("tp-gallery"),
            })),
            clipped,
          };
        });

        expect(report.overflow, `${at}: horizontal overflow`).toBeLessThanOrEqual(0);
        // The column is centred and never touches the screen edges.
        expect(report.mainLeft, at).toBeGreaterThanOrEqual(15);
        expect(Math.abs(report.mainLeft - report.mainRight), `${at}: centred`).toBeLessThanOrEqual(1);
        for (const img of report.images) {
          expect(img.left, `${at}: image inside the column`).toBeGreaterThanOrEqual(report.mainLeft - 1);
          expect(img.width, `${at}: image no wider than the column`).toBeLessThanOrEqual(report.mainWidth + 1);
        }
        for (const target of report.targets) expect(target.height, `${at}: touch target "${target.text}"`).toBeGreaterThanOrEqual(44);
        expect(report.fontSize, `${at}: body text size`).toBeGreaterThanOrEqual(16);
        expect(report.smallText, `${at}: text below 12px`).toEqual([]);
        expect(report.clipped, `${at}: clipped text`).toEqual([]);
        for (const grid of report.grids) {
          expect(grid.columns, `${at}: columns of a wide-${grid.wide} grid in a ${report.mainWidth}px column`).toBe(
            expectedColumns(grid.wide, report.mainWidth, grid.gallery),
          );
        }
      }
    });
  }
});

test("published pages carry no framework or editor code", async ({ page }) => {
  for (const slug of PAGES) {
    const response = await page.goto(BASE + slug);
    const html = await response!.text();
    expect(html, slug).not.toMatch(/<script[^>]+src=/);
    expect(html, slug).not.toMatch(/vue|quasar|pinia|__VUE|data-v-/i);
    // A page without a beacon or share button would need no script at all (unit-tested); here
    // every page has a beacon, so at most the one small inline script.
    expect((html.match(/<script>/g) ?? []).length, slug).toBeLessThanOrEqual(1);
    expect(html.length, `${slug} HTML size`).toBeLessThan(12_000);
  }
});
