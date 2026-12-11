import { expect, test } from "@playwright/test";

const BASE = "http://localhost:4174/p/";
const SLUGS = ["link-in-bio-basic", "business-card", "amharic", "products", "campaign", "telegram-whatsapp"];

for (const slug of SLUGS) {
  test(`published ${slug} fits the screen and runs under the CSP`, async ({ page }, info) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(String(e)));
    const requests: string[] = [];
    page.on("request", (r) => requests.push(r.url()));
    const response = await page.goto(BASE + slug);
    expect(response?.status()).toBe(200);
    // One shared stylesheet, applied; no framework or editor code; at most the one inline script.
    const sheets = requests.filter((u) => u.endsWith(".css"));
    expect(sheets).toHaveLength(1);
    expect(sheets[0]).toMatch(/\/p\/_assets\/pages\.[0-9a-f]{10}\.css$/);
    expect(await page.locator(".pages-root").evaluate((el) => getComputedStyle(el).display)).toBe("block");
    expect(await page.locator(".pages-root__main").evaluate((el) => getComputedStyle(el).display)).toBe("flex");
    expect(requests.filter((u) => /\.m?js(\?|$)/.test(u))).toEqual([]);
    expect(await page.locator("script[src]").count()).toBe(0);
    const html = await response!.text();
    expect(html).not.toMatch(/vue|quasar|pinia|__VUE/i);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // Tap targets are at least 44 px tall.
    const small = await page.$$eval(".tp-button, .tp-contact a, .tp-social__link", (els) => els.filter((e) => e.getBoundingClientRect().height < 44).length);
    expect(small).toBe(0);
    expect(problems).toEqual([]);
    await page.screenshot({ path: info.outputPath(`${slug}-${info.project.name}.png`), fullPage: true });
  });
}

test("Amharic text uses the self-hosted Ethiopic font", async ({ page }) => {
  await page.goto(BASE + "amharic");
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family));
  expect(loaded.map((f) => f.replace(/"/g, ""))).toContain("TP Serif");
  expect(await page.locator("html").getAttribute("lang")).toBe("am");
});

test("sends view and action beacons, and the share button works", async ({ page, context, request }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await page.goto(BASE + "business-card");
  const share = page.locator("[data-share]");
  await share.click();
  await expect(share).toHaveAttribute("data-copied", "");
  await expect
    .poll(async () => ((await (await request.get("http://localhost:4174/__beacons")).json()) as { page_id: string; action: string }[]).filter((b) => b.page_id === "pg_business_card").map((b) => b.action))
    .toEqual(expect.arrayContaining(["view", "share"]));
  // Each beacon says where the visitor came from (empty when they opened the page directly).
  const sent = (await (await request.get("http://localhost:4174/__beacons")).json()) as { page_id: string; ref?: unknown }[];
  expect(sent.filter((b) => b.page_id === "pg_business_card").every((b) => typeof b.ref === "string")).toBe(true);
});

test("business card offers the vCard", async ({ page, request }) => {
  await page.goto(BASE + "business-card");
  const link = page.locator('a[href$="/contact.vcf"]');
  await expect(link).toBeVisible();
  const vcf = await request.get(BASE + "business-card/contact.vcf");
  expect(await vcf.text()).toContain("BEGIN:VCARD");
});

test("product cards go from one column to two to three as the screen widens", async ({ page }, info) => {
  await page.goto(BASE + "products");
  const columns = await page.locator(".tp-products").evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(columns).toBe({ phone: 1, tablet: 2, desktop: 3 }[info.project.name as "phone" | "tablet" | "desktop"]);
  // The gallery keeps two columns even on phones and skips photos that weren't uploaded.
  await expect(page.locator(".tp-gallery li")).toHaveCount(1);
});

test("the campaign hero puts its image beside the text on wider screens", async ({ page }, info) => {
  await page.goto(BASE + "campaign");
  const text = await page.locator(".tp-hero__text").boundingBox();
  const image = await page.locator(".tp-hero__image").boundingBox();
  if (info.project.name === "phone") expect(image!.y).toBeGreaterThan(text!.y + text!.height - 1);
  else expect(image!.x).toBeGreaterThan(text!.x + text!.width - 1);
});

test("Telegram and WhatsApp buttons use the apps' colours on an outline-button page", async ({ page }) => {
  await page.goto(BASE + "telegram-whatsapp");
  const bg = (block: string) => page.locator(`[data-block="${block}"]`).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await bg("b_tg_channel")).toBe("rgb(31, 122, 194)");
  expect(await bg("b_wa_chat")).toBe("rgb(37, 211, 102)");
  expect(await bg("b_tg_bot")).toBe("rgba(0, 0, 0, 0)"); // colour=theme follows the page's outline buttons
  await expect(page.locator('[data-block="b_wa_chat"]')).toHaveAttribute("href", "https://tolink.et/m2");
  await expect(page.locator('[data-block="b_tg_chat"]')).toHaveAttribute("href", /^https:\/\/t\.me\/meron_agent\?text=/);
});
