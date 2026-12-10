import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

test('"Create new" offers a link or a QR code', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/');
  await page.getByTestId('create-new').click();
  await expect(page.getByTestId('create-new-dialog')).toContainText('What do you want to create?');
  await page.getByTestId('create-link-choice').click();
  await expect(page).toHaveURL(/\/links$/);
  await expect(page.getByText('Create a new link')).toBeVisible();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByTestId('create-new').click();
  await page.getByTestId('create-qr-choice').click();
  await expect(page).toHaveURL(/\/qr-codes$/);
  await expect(page.getByText('Create a new QR code')).toBeVisible();
});

test('L and Q open the create forms from anywhere', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/analytics');
  await expect(page.getByTestId('create-new')).toBeVisible();
  await page.keyboard.press('l');
  await expect(page.getByText('Create a new link')).toBeVisible();
  // Typing in the form does not trigger the shortcut again.
  await page.getByLabel('Destination URL').fill('q');
  await expect(page).toHaveURL(/\/links$/);
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.q-dialog')).toHaveCount(0);
  await page.keyboard.press('q');
  await expect(page.getByText('Create a new QR code')).toBeVisible();
});

test('viewers get no "Create new"', async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  await page.goto('/');
  await expect(page.getByTestId('workspace-name')).toHaveText('Acme');
  await expect(page.getByTestId('create-new')).toHaveCount(0);
  await page.keyboard.press('l');
  await expect(page).toHaveURL(/\/$/);
});

test('the menu collapses to icons and remembers it', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/');
  await page.getByTestId('toggle-mini').click();
  await expect(page.getByTestId('create-new')).not.toContainText('Create new');
  await page.reload();
  await expect(page.getByTestId('toggle-mini')).toHaveAttribute('aria-label', 'Expand menu');
});
