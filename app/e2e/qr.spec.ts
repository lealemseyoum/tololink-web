import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['editor']);
});

test('creating a website QR code also makes its short link', async ({ page, api }) => {
  await page.goto('/qr-codes');
  await page.getByTestId('create-qr').click();
  await page.getByTestId('qr-title').fill('Cafe poster');
  await page.getByLabel('Destination URL').fill('example.com/menu');
  await page.getByTestId('save').click();

  const card = page.getByTestId('qr-card');
  await expect(card).toHaveCount(1);
  await expect(card).toContainText('Cafe poster');
  await expect(card.getByTestId('qr-img')).toBeVisible();
  expect(api.links[0]).toMatchObject({
    destination: 'https://example.com/menu',
    title: 'Cafe poster',
  });

  const download = page.waitForEvent('download');
  await card.getByTestId('download').getByRole('button').first().click();
  expect((await download).suggestedFilename()).toBe('Cafe-poster.png');
});

test('a Wi-Fi code warns about low contrast', async ({ page, api }) => {
  await page.goto('/qr-codes');
  await page.getByTestId('create-qr').click();
  await page.getByRole('button', { name: 'Wi-Fi' }).click();
  await page.getByLabel('Network name (SSID)').fill('Cafe Guests');
  await page.getByTestId('qr-next').click();
  await page.getByTestId('dark').fill('#aaaaaa');
  await expect(page.getByTestId('contrast-warning')).toBeVisible();
  await page.getByTestId('dark').fill('#000000');
  await expect(page.getByTestId('contrast-warning')).toHaveCount(0);
  await page.getByTestId('save').click();

  await expect(page.getByTestId('qr-card')).toContainText('Wi-Fi');
  expect(api.qrCodes[0]).toMatchObject({
    type: 'wifi',
    content: { ssid: 'Cafe Guests', security: 'WPA', hidden: false },
  });
});

test('a link’s QR code page offers to create one for that link', async ({ page, api }) => {
  const link = api.addLink({ title: 'Menu' });
  await page.goto(`/qr-codes?link_id=${link.id as number}`);
  await expect(page.getByTestId('empty')).toContainText('This link has no QR code yet');
  await page.getByRole('link', { name: 'Create one' }).click();
  await expect(page.getByRole('main')).toContainText('Menu (tolink.et/');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('qr-card')).toHaveCount(1);
  expect(api.qrCodes[0]).toMatchObject({ link_id: link.id });
});

test('the empty QR list is a landing page, and its cards open the form on that type', async ({
  page,
}) => {
  await page.goto('/qr-codes');
  await expect(page.getByTestId('empty')).toContainText('QR codes for anything you print');
  await page.getByTestId('empty-card-wifi').click();
  await expect(page).toHaveURL(/\/qr-codes\/new\?type=wifi$/);
  await expect(page.getByLabel('Network name (SSID)')).toBeVisible();
});

test('the empty-list landing is not shown when a filter hides everything', async ({
  page,
  api,
}) => {
  const link = api.addLink({ title: 'Menu' });
  await page.goto(`/qr-codes?link_id=${String(link.id)}`);
  await expect(page.getByTestId('empty')).toContainText('This link has no QR code yet');
  await expect(page.getByTestId('empty-card-wifi')).toHaveCount(0);
});
