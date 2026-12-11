import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

test('create, edit and publish a page without leaving the dashboard', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/');
  await page.getByRole('link', { name: 'Pages' }).click();
  await expect(page).toHaveURL(/\/pages$/);
  await expect(page.getByText('0 of 1 page used')).toBeVisible();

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

test('the P shortcut opens the template picker', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/analytics');
  await expect(page.getByTestId('create-new')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page.getByText('Choose a template')).toBeVisible();
});
