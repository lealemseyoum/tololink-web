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
  // Viewers can't pay: no Upgrade button, and no create shortcuts.
  await expect(page.getByTestId('home-upgrade')).toHaveCount(0);
  await expect(page.getByTestId('plan-ask-admin')).toBeVisible();
  await expect(page.getByTestId('home-shortcuts')).toHaveCount(0);
});

test('Home shows what you have: stats and shortcuts', async ({ page, api }) => {
  api.addWorkspace('Acme', ['owner']);
  api.addLink({ title: 'Menu', back_half: 'menu' });
  api.addLink({ title: 'Shop', back_half: 'shop' });
  await page.goto('/');
  await expect(page.getByTestId('stat-links-value')).toHaveText('2');
  await expect(page.getByTestId('stat-qr-value')).toHaveText('0');
  await expect(page.getByTestId('stat-pages-value')).toHaveText('0');
  await expect(page.getByTestId('stat-engagements-value')).toHaveText('150');
  await expect(page.getByTestId('stat-engagements')).toContainText('Up 25% on the week before');
  await page.getByTestId('shortcut-qr').click();
  await expect(page).toHaveURL(/\/qr-codes\/new/);
});

test('a Free owner can upgrade from Home without opening settings', async ({ page, api }) => {
  api.addWorkspace('Acme', ['owner']);
  await page.goto('/');
  await expect(page.getByTestId('home-upgrade')).toHaveText('Upgrade');
  await page.getByTestId('home-upgrade').click();
  await expect(page).toHaveURL(/\/settings\/workspace\/plan/);
  await expect(page.getByTestId('upgrade')).toBeVisible();
});

test('near a limit, Home says what the next plan gives', async ({ page, api }) => {
  api.addWorkspace('Acme', ['owner']);
  api.limits['links.per_month'] = 10;
  for (let i = 0; i < 9; i++) api.addLink({ title: `L${i}`, back_half: `l${i}` });
  await page.goto('/');
  await expect(page.getByTestId('plan-nudge')).toContainText("You've used 90% of your short links");
  await expect(page.getByTestId('plan-nudge')).toContainText('3,000 new links a month');
});

test('a paid plan shows when it ends and offers Renew', async ({ page, api }) => {
  api.addWorkspace('Acme', ['owner']);
  api.plan = 'pro';
  api.planUntil = '2027-01-17T09:00:00Z';
  await page.goto('/');
  await expect(page.getByTestId('plan-name')).toHaveText('Pro');
  await expect(page.getByTestId('plan-until')).toHaveText('Runs until Jan 17, 2027');
  await expect(page.getByTestId('home-upgrade')).toHaveText('Renew');
  await expect(page.getByTestId('plan-nudge')).toHaveCount(0);
});

test('hitting the link limit opens the upgrade dialog, once', async ({ page, api }) => {
  api.addWorkspace('Acme', ['owner']);
  api.limits['links.per_month'] = 1;
  api.addLink({ title: 'Menu', back_half: 'menu' });
  await page.goto('/');
  await page.getByTestId('quick-destination').fill('shop.example.et/timket');
  await page.getByTestId('quick-submit').click();

  const dialog = page.getByTestId('upgrade-prompt');
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('upgrade-title')).toHaveText(
    "You've used this month's short links",
  );
  await expect(page.getByTestId('upgrade-message')).toHaveText(
    'Your plan allows 1 new links a month.',
  );
  await expect(page.getByTestId('upgrade-offer')).toContainText('3,000 new links a month');
  await expect(page.getByTestId('upgrade-offer')).toContainText('1,500.00');
  // The same sentence is not also toasted.
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

  await page.getByTestId('upgrade-go').click();
  await expect(page).toHaveURL(/\/settings\/workspace\/plan/);
  await expect(dialog).toBeHidden();
});

test('members who cannot pay are told to ask an admin, and may dismiss', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  api.limits['links.per_month'] = 1;
  api.addLink({ title: 'Menu', back_half: 'menu' });
  await page.goto('/');
  await page.getByTestId('quick-destination').fill('shop.example.et/timket');
  await page.getByTestId('quick-submit').click();

  await expect(page.getByTestId('upgrade-ask-admin')).toBeVisible();
  await expect(page.getByTestId('upgrade-go')).toHaveCount(0);
  await page.getByTestId('upgrade-dismiss').click();
  await expect(page.getByTestId('upgrade-prompt')).toBeHidden();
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
