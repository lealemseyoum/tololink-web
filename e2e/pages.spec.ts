import { expect, test } from "@playwright/test";

const BASE = "http://localhost:4174/p/";
const SLUGS = ["link-in-bio-basic", "business-card", "amharic"];

for (const slug of SLUGS) {
  test(`published ${slug} fits the screen and runs under the CSP`, async ({ page }, info) => {
    const problems: string[] = [];
    page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
    page.on("pageerror", (e) => problems.push(String(e)));
    const response = await page.goto(BASE + slug);
    expect(response?.status()).toBe(200);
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
});

test("business card offers the vCard", async ({ page, request }) => {
  await page.goto(BASE + "business-card");
  const link = page.locator('a[href$="/contact.vcf"]');
  await expect(link).toBeVisible();
  const vcf = await request.get(BASE + "business-card/contact.vcf");
  expect(await vcf.text()).toContain("BEGIN:VCARD");
});
