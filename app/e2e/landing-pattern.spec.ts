import { expect, test } from './fixtures/fake-api';

/**
 * The same shape on every product screen: Links, QR Codes, Pages and Campaigns each open with a
 * header, then (before anything exists) one banner and "start" cards, all filling the page.
 * Pages is drawn by its own package, so this is what keeps the four from drifting apart.
 */
const SCREENS = [
  { path: '/links', title: 'Links' },
  { path: '/qr-codes', title: 'QR Codes' },
  { path: '/pages', title: 'Pages' },
  { path: '/campaigns', title: 'Campaigns' },
];

for (const width of [1280, 820, 390]) {
  test(`all four first-run screens share one frame at ${width}px`, async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme', ['owner']);
    await page.setViewportSize({ width, height: 900 });

    const seen = [];
    for (const s of SCREENS) {
      await page.goto(s.path);
      await expect(page.getByTestId('empty-banner'), `${s.title} banner`).toBeVisible();
      const h1 = page.getByRole('heading', { level: 1, name: s.title, exact: true });
      await expect(h1).toBeVisible();
      const [title, banner, bannerStyle, titleStyle] = await Promise.all([
        h1.boundingBox(),
        page.getByTestId('empty-banner').boundingBox(),
        page.getByTestId('empty-banner').evaluate((el) => ({
          r: getComputedStyle(el).borderRadius,
          p: getComputedStyle(el).paddingLeft,
        })),
        h1.evaluate((el) => ({
          s: getComputedStyle(el).fontSize,
          w: getComputedStyle(el).fontWeight,
        })),
      ]);
      const cards = await page.getByTestId('empty').locator('a').count();
      expect(cards, `${s.title} has start cards`).toBeGreaterThanOrEqual(3);
      seen.push({
        screen: s.title,
        x: title!.x,
        bx: banner!.x,
        bw: banner!.width,
        bannerStyle,
        titleStyle,
      });
    }
    const [first, ...rest] = seen;
    for (const r of rest) {
      expect(r.x, `${r.screen} title x`).toBeCloseTo(first!.x, 0);
      expect(r.bx, `${r.screen} banner x`).toBeCloseTo(first!.bx, 0);
      expect(r.bw, `${r.screen} banner width`).toBeCloseTo(first!.bw, 0);
      expect(r.bannerStyle, `${r.screen} banner style`).toEqual(first!.bannerStyle);
      expect(r.titleStyle, `${r.screen} title style`).toEqual(first!.titleStyle);
    }
    // Filling the screen, not a centered column: the banner spans the content area.
    expect(first!.bw).toBeGreaterThan(width * 0.6);
  });
}
