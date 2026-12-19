import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures/fake-api';
import type { FakeApi } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

test('create, edit and publish a page without leaving the dashboard', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/');
  await page.getByRole('link', { name: 'Pages', exact: true }).click();
  await expect(page).toHaveURL(/\/pages$/);
  await expect(page.getByText('0 of 1 page used')).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'One page for everything you share' }),
  ).toBeVisible();

  // Create new -> Page opens the template picker inside the dashboard.
  await page.getByTestId('create-new').click();
  await page.getByTestId('create-page-choice').click();
  await expect(page).toHaveURL(/\/pages\/new/);
  await expect(page.getByText('Choose a template')).toBeVisible();
  await expect(page.getByTestId('create-new')).toBeVisible();

  await page.getByRole('button', { name: 'Use the Classic template (Link-in-bio)' }).click();
  await page.getByLabel('Page name').fill('Abebe Shop');
  await expect(page.getByLabel('Page address')).toHaveValue('abebe-shop');
  await page.getByRole('button', { name: 'Create page' }).click();

  // The editor is full screen and saved through ToloLink's API.
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);
  expect(api.pages[0]).toMatchObject({
    title: 'Abebe Shop',
    slug: 'abebe-shop',
    page_type: 'link_in_bio',
  });
  await expect(page.getByTestId('create-new')).toHaveCount(0);
  await page.getByRole('button', { name: 'Publish' }).click();
  // A page straight from a template still has sample content: publishing asks first.
  await page.getByRole('alertdialog').getByRole('button', { name: 'Publish anyway' }).click();
  await expect.poll(() => api.pages[0]!.state).toBe('published');
  expect(api.pages[0]!.version).toBe(1);

  // Publishing goes back to the list, with a toast that links to the live page.
  await expect(page).toHaveURL(/\/pages$/);
  await expect(page.getByText('Your page is live')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open' })).toBeVisible();
  // The plan's one page is used, so it offers the plan page.
  await expect(page.getByText('1 of 1 page used')).toBeVisible();
  await expect(page.getByText('Abebe Shop')).toBeVisible();
});

test('the empty list offers a card per page type that opens the picker on that type', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/pages');
  await page.getByTestId('use-case-business_card').click();
  await expect(page).toHaveURL(/\/pages\/new\?type=business_card$/);
  await expect(page.getByText('Choose a template')).toBeVisible();
  await expect(
    page.getByRole('button', { name: /^Use the .* template \(Digital business card\)$/ }).first(),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /\(Link-in-bio\)$/ })).toHaveCount(0);
});

test('a viewer sees why the list is empty, without create actions', async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  api.canEditPages = false;
  await page.goto('/pages');
  await expect(page.getByRole('heading', { name: 'No pages yet' })).toBeVisible();
  await expect(page.getByTestId('use-case-link_in_bio')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Create your first page/ })).toHaveCount(0);
});

test('publishing with sample content asks first; Review opens the first sample block', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/pages/new/setup?template=bio_classic');
  await page.getByLabel('Page name').fill('Abebe Shop');
  await page.getByRole('button', { name: 'Create page' }).click();
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);

  await page.getByRole('button', { name: 'Publish' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog.getByText('Publish with sample content?')).toBeVisible();

  // Review: nothing is published and a block's card is open for editing.
  await dialog.getByRole('button', { name: 'Review sample content' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();
  expect(api.pages[0]!.state).toBe('draft');
});

/** Opens Design on a new Classic page, then switches its template background to a flat colour. */
async function openDesignTab(page: Page, api: FakeApi) {
  await page.goto('/pages/new/setup?template=bio_classic');
  await page.getByLabel('Page name').fill('Abebe Shop');
  await page.getByRole('button', { name: 'Create page' }).click();
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);
  await page.getByRole('tab', { name: 'Design' }).click();
  await expect(page.getByRole('heading', { name: 'Background' })).toBeVisible();
  // Templates come with a background of their own.
  await expect(page.getByRole('radio', { name: 'Gradient' })).toBeChecked();
  await page.getByRole('radio', { name: 'Colour' }).click();
  await expect
    .poll(() => (api.pages[0]!.document as { theme: object }).theme)
    .not.toHaveProperty('backdrop');
}

test('a gradient background is saved, and choosing Colour again removes it from the document', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await openDesignTab(page, api);
  const theme = () => (api.pages[0]!.document as { theme: Record<string, unknown> }).theme;
  const flat = { ...theme() };
  expect(flat).not.toHaveProperty('backdrop');

  await page.getByRole('radio', { name: 'Gradient' }).click();
  await page
    .getByRole('group', { name: 'Gradient presets' })
    .getByRole('button', { name: 'Ocean' })
    .click();
  await expect
    .poll(() => theme()['backdrop'])
    .toEqual({
      kind: 'gradient',
      from: '#0C4A6E',
      to: '#0E7490',
      angle: 160,
    });

  // Back to a single colour: the key is gone, not set to "none", so nothing counts as changed.
  await page.getByRole('radio', { name: 'Colour' }).click();
  await expect.poll(() => 'backdrop' in theme()).toBe(false);
  expect(theme()).toEqual(flat);
});

test('a picture background is uploaded, covered by the background colour, and can be removed', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await openDesignTab(page, api);
  const backdrop = () =>
    (api.pages[0]!.document as { theme: { backdrop?: Record<string, unknown> } }).theme.backdrop;

  await page.getByRole('radio', { name: 'Picture' }).click();
  // Nothing is saved until a picture exists: the document stays valid.
  expect(backdrop()).toBeUndefined();
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
    'base64',
  );
  await page.locator('input[type=file]').first().setInputFiles({
    name: 'cover.png',
    mimeType: 'image/png',
    buffer: png,
  });
  await expect.poll(backdrop).toMatchObject({
    kind: 'image',
    image_asset_id: expect.stringMatching(/^a_up\d+$/),
    overlay: 60,
  });

  await page.getByRole('slider', { name: /Cover/ }).fill('80');
  await expect.poll(() => backdrop()?.['overlay']).toBe(80);

  await page.getByRole('button', { name: 'Remove' }).click();
  await expect.poll(backdrop).toBeUndefined();
  // Still on Picture, ready for another upload.
  await expect(page.getByRole('button', { name: 'Upload' })).toBeVisible();
});

test('picking a colour preset puts the page back on a flat background', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await openDesignTab(page, api);
  const theme = () => (api.pages[0]!.document as { theme: Record<string, unknown> }).theme;
  await page.getByRole('radio', { name: 'Gradient' }).click();
  await expect.poll(() => theme()['backdrop']).toBeTruthy();
  await page
    .getByRole('group', { name: 'Colour presets' })
    .getByRole('button', { name: 'Midnight' })
    .click();
  await expect.poll(() => 'backdrop' in theme()).toBe(false);
  await expect(page.getByRole('radio', { name: 'Colour' })).toBeChecked();
});

test('a pattern is saved, and choosing Colour removes it', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await openDesignTab(page, api);
  const theme = () => (api.pages[0]!.document as { theme: Record<string, unknown> }).theme;
  await page.getByRole('radio', { name: 'Pattern' }).click();
  await page
    .getByRole('group', { name: 'Pattern presets' })
    .getByRole('button', { name: 'Grid' })
    .click();
  await expect.poll(() => theme()['backdrop']).toEqual({ kind: 'pattern', pattern: 'grid' });
  await page.getByRole('radio', { name: 'Colour' }).click();
  await expect.poll(() => theme()).not.toHaveProperty('backdrop');
});

test('the P shortcut opens the template picker', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/analytics');
  await expect(page.getByTestId('create-new')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByText('Choose a template')).toBeVisible();
});

test("a page's menu opens its analytics, and the list shows its views", async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  api.pages.push({
    id: 'p1',
    title: 'Abebe Shop',
    slug: 'abebe-shop',
    page_type: 'link_in_bio',
    state: 'published',
    version: 1,
    document: {
      schema_version: 1,
      page_type: { id: 'link_in_bio', version: 1 },
      blocks: [],
    },
    published_document: {},
    updated_at: new Date().toISOString(),
  });
  await page.goto('/pages');
  await expect(page.getByText('42 views')).toBeVisible();

  await page.getByRole('button', { name: 'More actions for Abebe Shop' }).click();
  await page
    .getByRole('menuitem', { name: 'Analytics' })
    .or(page.getByText('Analytics', { exact: true }).last())
    .click();
  await expect(page).toHaveURL(/\/analytics\/pages\/p1$/);
  await expect(page.getByTestId('page-title')).toHaveText('Abebe Shop');
  await expect(page.getByTestId('kpi-views').getByTestId('kpi-value')).toHaveText('120');
  await expect(page.getByTestId('kpi-ctr').getByTestId('kpi-value')).toHaveText('40%');
  await expect(page.getByTestId('kpi-views').getByTestId('kpi-change')).toContainText('+20%');
  await expect(page.getByTestId('breakdown-page-links')).toContainText('shop.et/menu');
  await expect(page.getByTestId('breakdown-page-referrers')).toContainText('www.instagram.com');
  await expect(page.getByTestId('breakdown-page-sources')).toContainText('QR code');
  await expect(page.getByTestId('breakdown-page-taps')).toContainText('Share');

  await page.getByTestId('page-period').getByRole('button', { name: '7 days' }).click();
  await expect
    .poll(() =>
      api.reportQueries
        .filter((q) => q.report === 'page')
        .at(-1)
        ?.params.get('period'),
    )
    .toBe('7d');
});

test('the editor swaps the preview column for a Preview button on narrow screens', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/pages/new/setup?template=bio_classic');
  await page.getByLabel('Page name').fill('Abebe Shop');
  await expect(page.getByLabel('Page address')).toHaveValue('abebe-shop');
  await page.getByRole('button', { name: 'Create page' }).click();
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);

  // Wide: the preview column is beside the blocks; no floating button.
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.getByLabel('Phone preview')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeHidden();

  // Below 1024px, tablet and phone: the column is gone and a button opens the preview.
  for (const width of [900, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByLabel('Phone preview')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
  }
  // While a block is open its card has the room: the button gets out of the way of "Done".
  await page
    .getByRole('button', { name: /^Edit / })
    .first()
    .click();
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'Preview', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(page.getByRole('dialog').getByText('Draft preview')).toBeVisible();
  await page.getByRole('button', { name: 'Close preview' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('deleting a page asks first, then removes it', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/pages/new/setup?template=bio_classic');
  await page.getByLabel('Page name').fill('Abebe Shop');
  await expect(page.getByLabel('Page address')).toHaveValue('abebe-shop');
  await page.getByRole('button', { name: 'Create page' }).click();
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);
  await page.goto('/pages');

  // Cancel leaves it alone.
  await page.getByRole('button', { name: 'More actions for Abebe Shop' }).click();
  await page.getByRole('menuitem', { name: 'Delete page' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(api.pages).toHaveLength(1);

  await page.getByRole('button', { name: 'More actions for Abebe Shop' }).click();
  await page.getByRole('menuitem', { name: 'Delete page' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete page' }).click();
  await expect.poll(() => api.pages.length).toBe(0);
  await expect(page.getByText('Abebe Shop')).toHaveCount(0);
});

/** Every asset id in a document, i.e. every string under a key ending in asset_id. */
function assetIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(assetIds);
  if (value && typeof value === 'object')
    return Object.entries(value).flatMap(([k, v]) =>
      k.endsWith('asset_id') && typeof v === 'string' ? [v] : assetIds(v),
    );
  return [];
}

test("a new page from a template gets the template's pictures uploaded to it", async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/pages/new/setup?template=shop_grid');
  await page.getByLabel('Page name').fill('Tigist Handmade');
  await page.getByRole('button', { name: 'Create page' }).click();
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);
  // The shop's photo and its four products.
  await expect.poll(() => api.uploaded.length).toBe(5);
  const ids = () => assetIds(api.pages[0]!.document);
  await expect.poll(() => ids().length).toBe(5);
  expect(ids().every((id) => /^a_up\d+$/.test(id))).toBe(true);
  expect(JSON.stringify(api.pages[0]!.document)).not.toContain('tpl_');
});

test('a page is still created, without its pictures, when the uploads fail', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  api.failUploads = true;
  await page.goto('/pages/new/setup?template=bio_classic');
  await page.getByLabel('Page name').fill('Selam');
  await page.getByRole('button', { name: 'Create page' }).click();
  await expect(page).toHaveURL(/\/pages\/p1\/build$/);
  expect(api.pages).toHaveLength(1);
  expect(assetIds(api.pages[0]!.document)).toEqual([]);
  expect(JSON.stringify(api.pages[0]!.document)).not.toContain('tpl_');
  // The editor still shows the sample avatar where the photo goes.
  await expect(page.getByText('Selam Tesfaye').first()).toBeVisible();
});

function seedPage(api: FakeApi, state: 'draft' | 'published') {
  api.pages.push({
    id: 'p1',
    title: 'Abebe Shop',
    slug: 'abebe-shop',
    page_type: 'link_in_bio',
    state,
    version: state === 'published' ? 1 : 0,
    document: JSON.parse(
      readFileSync(
        new URL('../../pages/packages/fixtures/pages/link-in-bio-basic.json', import.meta.url),
        'utf8',
      ),
    ) as object,
    published_document: state === 'published' ? {} : null,
    updated_at: new Date().toISOString(),
  });
}

test('a published page has a QR code to preview, colour and download', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  seedPage(api, 'published');
  await page.goto('/pages');

  await page.getByRole('button', { name: 'QR code for Abebe Shop' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Scanning it opens https://tolink.et/p/abebe-shop')).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'QR code for Abebe Shop' })).toBeVisible();
  await expect(dialog.getByText(/QR codes you already printed stop working/)).toBeVisible();

  // A colour asks for a new image in that colour.
  await dialog.getByRole('radio', { name: 'Blue' }).check();
  await expect.poll(() => api.qrRequests.at(-1)).toContain('dark=%231d4ed8');

  const svg = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'SVG (for print)' }).click();
  expect((await svg).suggestedFilename()).toBe('abebe-shop-qr.svg');

  const png = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'PNG', exact: true }).click();
  expect((await png).suggestedFilename()).toBe('abebe-shop-qr.png');
  expect(api.qrRequests.at(-1)).toContain('format=png');
  expect(api.qrRequests.at(-1)).toContain('size=1024');
});

test('the QR code is in the menu of a published page, not of a draft', async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  seedPage(api, 'published');
  await page.goto('/pages');
  await page.getByRole('button', { name: 'More actions for Abebe Shop' }).click();
  await expect(page.getByRole('menuitem', { name: 'QR code' })).toBeVisible();
  await page.getByRole('menuitem', { name: 'QR code' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'QR code' })).toBeVisible();
});

test('a draft page has no QR code yet', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  seedPage(api, 'draft');
  await page.goto('/pages');
  await expect(page.getByText('Abebe Shop')).toBeVisible();
  await expect(page.getByRole('button', { name: 'QR code for Abebe Shop' })).toHaveCount(0);
  await page.getByRole('button', { name: 'More actions for Abebe Shop' }).click();
  await expect(page.getByRole('menuitem', { name: 'QR code' })).toHaveCount(0);
});
