import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

test('quick create makes a short link from Home', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/');
  await expect(page.getByTestId('recent-empty')).toBeVisible();
  await expect(page.getByTestId('quick-left')).toHaveText('50 links left this month');
  await page.getByTestId('quick-destination').fill('shop.example.et/timket');
  await page.getByTestId('quick-back-half').fill('timket');
  await page.getByTestId('quick-submit').click();

  await expect(page.getByTestId('quick-short-url')).toHaveText('tolink.et/timket');
  expect(api.links[0]!.destination).toBe('https://shop.example.et/timket');
  await expect(page.getByTestId('recent-link')).toHaveCount(1);
  await expect(page.getByTestId('recent-link')).toContainText('tolink.et/timket');
  await expect(page.getByTestId('quick-left')).toHaveText('49 links left this month');
});

test('quick create makes a QR code from Home', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/');
  await page.getByTestId('quick-kind').getByRole('button', { name: 'QR code' }).click();
  await page.getByTestId('quick-destination').fill('example.com/menu');
  await page.getByTestId('quick-submit').click();
  await expect(page.getByTestId('quick-result').getByTestId('qr-img')).toBeVisible();
  await expect(page.getByTestId('quick-download')).toBeVisible();
  expect(api.links[0]!.destination).toBe('https://example.com/menu');
});

test('Home shows the plan limits and recent links', async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  api.addLink({ title: 'Menu', back_half: 'menu' });
  await page.goto('/');
  await expect(page.getByTestId('plan-name')).toHaveText('Free');
  await expect(page.getByTestId('usage-links.per_month')).toContainText('1 of 50 used');
  await expect(page.getByTestId('usage-links.per_month')).toContainText('this month');
  await expect(page.getByTestId('recent-link')).toContainText('Menu');
  await expect(page.getByTestId('quick-submit')).toBeDisabled();
});

test('the homepage form fills quick create after sign-in', async ({ page, api }) => {
  api.signedIn = false;
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/?url=example.com%2Fmenu&type=qr');
  await expect(page).toHaveURL(/sign-in/);
  api.signedIn = true;
  await page.goto(new URL(page.url()).searchParams.get('redirect') ?? '/');
  await expect(page.getByTestId('quick-destination')).toHaveValue('example.com/menu');
  await expect(page.getByTestId('quick-submit')).toHaveText('Create QR code');
  await expect(page).toHaveURL(/\/$/);
});
