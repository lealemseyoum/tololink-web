import { expect, test, type Page } from "@playwright/test";

async function newPage(page: Page, template: "Classic" | "Classic card" | "Shop grid" | "Launch" = "Classic"): Promise<void> {
  await page.goto("http://localhost:4173/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("button", { name: new RegExp(`from the ${template} template`) }).click();
  await expect(page).toHaveURL(/\/edit\/[a-z0-9]+$/);
  await expect(page.locator(".page-preview__host")).toBeVisible();
}

const isPhone = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

async function openBlocks(page: Page): Promise<void> {
  if (isPhone(page)) await page.getByRole("button", { name: "Blocks and page settings" }).click();
}

test("edits a page, autosaves it and keeps it after a reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await newPage(page);

  await page.locator(".page-preview__host [data-block]").first().click();
  const name = page.getByLabel("Name", { exact: true });
  await expect(name).toBeVisible();
  await name.fill("Abebe Kebede");
  await expect(page.locator(".page-preview__host .tp-profile__name")).toHaveText("Abebe Kebede");
  await expect(page.getByRole("status").filter({ hasText: /Saved/ })).toBeVisible({ timeout: 5000 });

  await page.reload();
  await expect(page.locator(".page-preview__host .tp-profile__name")).toHaveText("Abebe Kebede");
  // The editor itself never scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("moves blocks with the keyboard and undoes it", async ({ page }) => {
  await newPage(page);
  await openBlocks(page);
  const items = page.locator(".block-list__item");
  await expect(items.first()).toContainText("Profile");
  await items.nth(1).click();
  if (isPhone(page)) await page.keyboard.press("Escape");
  const second = (await items.nth(1).locator(".q-item__label").first().textContent())!.trim();
  await page.locator("body").press("Alt+ArrowDown");
  await expect(page.locator("[aria-live=polite]").filter({ hasText: "Moved to position 3" })).toHaveCount(1);
  await openBlocks(page);
  await expect(items.nth(2)).toContainText(second);
  await page.locator("body").press("Control+z");
  await expect(items.nth(1)).toContainText(second);
});

test("blocks publishing until problems are fixed", async ({ page }) => {
  await newPage(page, "Classic card");
  await openBlocks(page);
  await page.getByRole("button", { name: "Contact", exact: true }).click();
  const email = page.getByLabel(/^Email/);
  await email.fill("not an email");
  if (isPhone(page)) await page.getByRole("button", { name: "Done" }).click();
  const fix = page.getByRole("button", { name: /problems? to fix/ });
  await expect(fix).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/before publishing/)).toBeVisible();
  // Publishing selected the block with the problem; on narrow screens its properties reopen.
  await email.fill("selam@example.com");
  if (isPhone(page)) await page.getByRole("button", { name: "Done" }).click();
  await expect(fix).toHaveCount(0);
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("Published", { exact: true })).toBeVisible();
});

test("shows a clear error for a page that doesn't exist", async ({ page }) => {
  await page.goto("http://localhost:4173/edit/nosuchpage");
  await expect(page.getByRole("alert")).toContainText("This page couldn't be opened.");
  await page.getByRole("link", { name: "All pages" }).click();
  await expect(page.getByText("Start a page")).toBeVisible();
});

test("applies a colour preset", async ({ page }) => {
  await newPage(page);
  await openBlocks(page);
  await page.getByRole("tab", { name: "Page" }).click();
  await page.getByRole("button", { name: "Midnight" }).click();
  await expect(page.locator(".page-preview__host .pages-root")).toHaveCSS("background-color", "rgb(15, 23, 42)");
});

test("screenshot", async ({ page }, info) => {
  await newPage(page);
  await page.screenshot({ path: info.outputPath(`editor-${info.project.name}.png`) });
});

test("builds a products page: adds a product and switches to three columns on wider screens", async ({ page }) => {
  await newPage(page, "Shop grid");
  await page.locator(".page-preview__host .tp-products").click();
  await page.getByRole("button", { name: "Add item" }).click();
  const names = page.getByLabel("Name", { exact: true });
  await names.last().fill("Gift box");
  await expect(page.locator(".page-preview__host .tp-product__name").last()).toHaveText("Gift box");
  await page.getByLabel("Columns").click();
  await page.getByRole("option", { name: "3 columns" }).click();
  await expect(page.locator(".page-preview__host .tp-products")).toHaveClass(/tp-grid--wide-3/);
  if (isPhone(page)) await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: /problems? to fix/ })).toHaveCount(0);
});

test("a campaign page keeps its hero", async ({ page }) => {
  await newPage(page, "Launch");
  await openBlocks(page);
  const hero = page.getByRole("button", { name: "Hero", exact: true });
  await expect(hero.getByRole("button", { name: "Delete" })).toBeDisabled();
});
