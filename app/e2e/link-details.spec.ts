import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['editor']);
});

test('a link opens its details with its own analytics', async ({ page, api }) => {
  api.addLink({
    title: 'Menu',
    back_half: 'menu',
    destination: 'https://cafe.example.et/menu',
    tags: ['food'],
  });
  await page.goto('/links');
  await page.getByTestId('link-details').click();

  await expect(page).toHaveURL(/\/links\/1$/);
  await expect(page.getByTestId('link-title')).toHaveText('Menu');
  await expect(page.getByTestId('details-short-url')).toHaveText('tolink.et/menu');
  await expect(page.getByTestId('details-card')).toContainText('cafe.example.et/menu');
  await expect(page.getByTestId('details-card')).toContainText('food');
  // Scoped to the link: the fake API answers 50 engagements instead of 150.
  await expect(page.getByTestId('kpi-total').getByTestId('kpi-value')).toHaveText('50');
  await expect(page.getByTestId('breakdown-details-referrers')).toContainText('t.me');
  await expect(page.getByTestId('breakdown-details-countries')).toContainText('Ethiopia');
});

test('creating a QR code from the details page', async ({ page, api }) => {
  api.addLink({ title: 'Menu', back_half: 'menu' });
  await page.goto('/links/1');
  await page.getByTestId('details-create-qr').click();
  await expect(page.getByText('Create a new QR code')).toBeVisible();
  await page.getByTestId('save').click();
  await expect(page.getByTestId('qr-card')).toHaveCount(1);
  expect(api.qrCodes[0]).toMatchObject({ link_id: 1 });
});

test('editing from the details page', async ({ page, api }) => {
  api.addLink({ title: 'Menu', back_half: 'menu' });
  await page.goto('/links/1');
  await page.getByTestId('details-edit').click();
  await page.getByLabel('Title (optional)').fill('Lunch menu');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('link-title')).toHaveText('Lunch menu');
});
