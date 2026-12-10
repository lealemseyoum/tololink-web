import { expect, test, type Page } from "@playwright/test";

type Template = "Classic" | "Classic card" | "Shop grid" | "Launch" | "Night" | "Café menu";

/** Pages list -> template picker -> name your page -> editor (Build tab). */
async function newPage(page: Page, template: Template = "Classic", name = "My page"): Promise<void> {
  await page.goto("http://localhost:4173/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole("link", { name: "Create your first page" }).click();
  await expect(page).toHaveURL(/\/pages\/new$/);
  await page.getByRole("button", { name: new RegExp(`^Use the ${template} template`) }).click();
  await expect(page).toHaveURL(/\/pages\/new\/setup\?template=/);
  await page.getByLabel("Page name").fill(name);
  await page.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/pages\/[a-z0-9]+\/build$/);
  await expect(page.getByRole("tab", { name: "Build" })).toHaveAttribute("aria-selected", "true");
}

/** The preview sits beside the blocks on wide screens and behind a Preview button on narrow ones. */
const isNarrow = (page: Page) => (page.viewportSize()?.width ?? 0) < 1024;

async function preview(page: Page, check: (host: ReturnType<Page["locator"]>) => Promise<void>): Promise<void> {
  if (isNarrow(page)) await page.getByRole("button", { name: "Preview" }).click();
  await check(page.locator(".page-preview__host").last());
  if (isNarrow(page)) await page.getByRole("button", { name: "Close preview" }).click();
}

const card = (page: Page, name: string) => page.locator("[data-block-card]").filter({ has: page.locator(".block-card__type", { hasText: new RegExp(`^${name}$`) }) });

test("creates a page from a template, edits it, autosaves and keeps it after a reload", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await newPage(page, "Classic", "Abebe's links");
  await expect(page.getByText("Abebe's links").first()).toBeVisible();

  const profile = card(page, "Profile");
  await expect(profile.getByText("Sample content")).toBeVisible();
  await page.getByRole("button", { name: "Edit Profile" }).click();
  const name = page.getByLabel("Name", { exact: true });
  await name.fill("Abebe Kebede");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(profile.getByText("Sample content")).toHaveCount(0);
  await expect(profile).toContainText("Abebe Kebede");
  await preview(page, (host) => expect(host.locator(".tp-profile__name")).toHaveText("Abebe Kebede"));
  await expect(page.getByRole("status").filter({ hasText: /Saved/ })).toBeVisible({ timeout: 5000 });

  await page.reload();
  await expect(card(page, "Profile")).toContainText("Abebe Kebede");
  // The editor itself never scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test("starts a blank page from scratch", async ({ page }) => {
  await page.goto("http://localhost:4173/pages/new?type=business_card");
  await page.getByRole("button", { name: "Start from scratch" }).click();
  await expect(page).toHaveURL(/\/pages\/new\/setup\?blank=business_card$/);
  await page.getByLabel("Page name").fill("Blank card");
  await page.getByRole("button", { name: "Create page" }).click();
  await expect(page.locator("[data-block-card] .block-card__type")).toHaveText(["Profile", "Contact", "Save contact"]);
});

test("asks for a page name before creating it", async ({ page }) => {
  await page.goto("http://localhost:4173/pages/new/setup?template=bio_classic");
  await page.getByRole("button", { name: "Create page" }).click();
  await expect(page.getByText("Give your page a name.")).toBeVisible();
  await expect(page).toHaveURL(/\/pages\/new\/setup/);
});

test("adds a block from the Add dialog and opens it", async ({ page }) => {
  await newPage(page);
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^Heading/ }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("Text", { exact: true })).toBeVisible();
  await expect(card(page, "Heading")).toHaveClass(/block-card--open/);
});

test("moves blocks with the keyboard and undoes it", async ({ page }) => {
  await newPage(page);
  const types = page.locator("[data-block-card] .block-card__type");
  await expect(types.first()).toHaveText("Profile");
  const second = (await types.nth(1).textContent())!.trim();
  await page.getByRole("button", { name: `Edit ${second}` }).click();
  await page.locator("body").press("Alt+ArrowDown");
  await expect(page.locator("[aria-live=polite]").filter({ hasText: "Moved to position 3" })).toHaveCount(1);
  await expect(types.nth(2)).toHaveText(second);
  await page.locator("body").press("Control+z");
  await expect(types.nth(1)).toHaveText(second);
});

test("hides a block with its switch", async ({ page }) => {
  await newPage(page);
  const links = card(page, "Links");
  await links.getByRole("switch").click();
  await expect(links.getByText("Hidden", { exact: true }).first()).toBeVisible();
  await preview(page, (host) => expect(host.locator(".tp-links")).toHaveCount(0));
});

test("blocks publishing until problems are fixed, then shows the publish state", async ({ page }) => {
  await newPage(page, "Classic card");
  await page.getByRole("button", { name: "Edit Contact", exact: true }).click();
  const email = page.getByLabel(/^Email/);
  await email.fill("not an email");
  const fix = page.getByRole("button", { name: /problems? to fix/ });
  await expect(fix).toBeVisible();
  await expect(card(page, "Contact")).toContainText("Needs a fix");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText(/before publishing/)).toBeVisible();
  await email.fill("selam@example.com");
  await expect(fix).toHaveCount(0);
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".q-notification").filter({ hasText: "Published" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Published" })).toBeVisible();

  await email.fill("abebe@example.com");
  await expect(page.getByRole("button", { name: "Publish changes" })).toBeVisible();
  await page.getByRole("link", { name: "All pages" }).click();
  await expect(page.getByText("Unpublished changes")).toBeVisible();
  // Each page card shows a live thumbnail of the page (not on phones).
  if ((page.viewportSize()?.width ?? 0) >= 600) await expect(page.locator(".page-card__thumb .tp-profile__name")).toHaveCount(1);
});

test("shows a clear error for a page that doesn't exist", async ({ page }) => {
  await page.goto("http://localhost:4173/pages/nosuchpage/build");
  await expect(page.getByRole("alert")).toContainText("This page couldn't be opened.");
  await page.getByRole("link", { name: "All pages" }).click();
  await expect(page.getByRole("heading", { name: "Pages" })).toBeVisible();
});

test("design tab is its own route and applies a colour preset", async ({ page }) => {
  await newPage(page);
  await page.getByRole("tab", { name: "Design" }).click();
  await expect(page).toHaveURL(/\/design$/);
  await page.getByRole("button", { name: "Midnight" }).click();
  await page.getByRole("radio", { name: "Pill" }).click();
  await preview(page, (host) => expect(host.locator(".pages-root")).toHaveCSS("background-color", "rgb(15, 23, 42)"));
  // Reloading the route keeps the tab.
  await page.reload();
  await expect(page.getByRole("tab", { name: "Design" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Midnight" })).toHaveAttribute("aria-pressed", "true");
});

test("old editor links still work", async ({ page }) => {
  await newPage(page);
  const id = /\/pages\/([a-z0-9]+)\//.exec(page.url())![1]!;
  await page.goto(`http://localhost:4173/edit/${id}`);
  await expect(page).toHaveURL(new RegExp(`/pages/${id}/build$`));
  await page.goto("http://localhost:4173/create?type=campaign");
  await expect(page).toHaveURL(/\/pages\/new\?type=campaign$/);
  await page.goto("http://localhost:4173/");
  await expect(page).toHaveURL(/\/pages$/);
});

test("suggests an address from the name and refuses one that is taken", async ({ page }) => {
  await newPage(page, "Classic", "Abebe's links");
  await page.getByRole("link", { name: "All pages" }).click();
  await expect(page.getByText(/\/p\/abebes-links$/)).toBeVisible();
  await expect(page.getByText("1 page", { exact: true })).toBeVisible();

  await page.goto("http://localhost:4173/pages/new/setup?template=bio_night");
  await page.getByLabel("Page name").fill("Abebe's links");
  await expect(page.getByLabel("Page address")).toHaveValue("abebes-links");
  await expect(page.getByText("Another page has this address.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create page" })).toBeDisabled();
  await page.getByLabel("Page address").fill("abebe-night");
  await expect(page.getByText("This address is free.")).toBeVisible();
  await page.getByRole("button", { name: "Create page" }).click();
  await expect(page).toHaveURL(/\/pages\/[a-z0-9]+\/build$/);
});

test("renames a page and changes its address from the pages list", async ({ page }) => {
  await newPage(page, "Classic", "First name");
  await page.getByRole("link", { name: "All pages" }).click();
  await page.getByRole("button", { name: "More actions for First name" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).or(page.getByText("Rename", { exact: true })).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Page name").fill("Second name");
  await dialog.getByLabel("Page address").fill("second");
  await expect(dialog.getByText("This address is free.")).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("link", { name: "Second name", exact: true })).toBeVisible();
  await expect(page.getByText(/\/p\/second$/)).toBeVisible();
});

test("screenshot", async ({ page }, info) => {
  await newPage(page, "Café menu", "Selam Café");
  await page.screenshot({ path: info.outputPath(`editor-${info.project.name}.png`) });
  await page.goto("http://localhost:4173/pages/new");
  await page.screenshot({ path: info.outputPath(`templates-${info.project.name}.png`) });
});

test("builds a products page: adds a product and switches to three columns on wider screens", async ({ page }) => {
  await newPage(page, "Shop grid");
  await page.getByRole("button", { name: "Edit Products and services" }).click();
  await page.getByRole("button", { name: "Add item" }).click();
  const names = page.getByLabel("Name", { exact: true });
  await names.last().fill("Gift box");
  await page.getByLabel("Columns").click();
  await page.getByRole("option", { name: "3 columns" }).click();
  await expect(page.getByRole("button", { name: /problems? to fix/ })).toHaveCount(0);
  await preview(page, async (host) => {
    await expect(host.locator(".tp-product__name").last()).toHaveText("Gift box");
    await expect(host.locator(".tp-products")).toHaveClass(/tp-grid--wide-3/);
  });
});

test("a campaign page keeps its hero", async ({ page }) => {
  await newPage(page, "Launch");
  await page.getByRole("button", { name: "More actions for Hero" }).click();
  await expect(page.getByRole("menuitem").filter({ hasText: "Delete" }).or(page.locator(".q-item").filter({ hasText: "Delete" }))).toHaveClass(/disabled/);
});

test("a wide preview is scaled to fit and never squeezes the blocks column", async ({ page }) => {
  test.skip(isNarrow(page), "the preview sits beside the blocks only on wide screens");
  await newPage(page);
  for (const size of ["Tablet", "Desktop", "Phone"]) {
    await page.getByRole("button", { name: `${size} preview` }).click();
    const main = await page.locator(".editor__main").boundingBox();
    expect(main!.width, size).toBeGreaterThanOrEqual(380);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), size).toBe(true);
  }
  await page.getByRole("button", { name: "Desktop preview" }).click();
  await expect(page.getByText(/Desktop \(1280 px\) shown at \d+%/)).toBeVisible();
  await page.locator(".page-preview__host .tp-profile__name").click();
  await expect(card(page, "Profile")).toHaveClass(/block-card--open/);
});
