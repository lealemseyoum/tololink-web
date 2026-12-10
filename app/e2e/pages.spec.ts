import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

test('Pages is in the menu and in "Create new"', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  api.pages = [
    {
      id: 'p1',
      title: 'Abebe',
      slug: 'abebe',
      page_type: 'link_in_bio',
      state: 'changed',
      url: 'https://tolink.et/p/abebe',
      document: {},
      version: 2,
      published_at: null,
      updated_at: null,
    },
  ];
  await page.goto('/');
  await page.getByRole('link', { name: 'Pages' }).click();
  await expect(page).toHaveURL(/\/pages$/);
  await expect(page.getByTestId('pages-usage')).toHaveText('1 of 1 page used');
  await expect(page.getByTestId('page-row')).toContainText('https://tolink.et/p/abebe');
  await expect(page.getByTestId('page-row')).toContainText('Unpublished changes');
  await expect(page.getByTestId('pages-upgrade')).toBeVisible();

  await page.goto('/');
  await page.getByTestId('create-new').click();
  await page.getByTestId('create-page-choice').click();
  await expect(page).toHaveURL(/\/pages$/);
  await page.goto('/analytics');
  await expect(page.getByTestId('create-new')).toBeVisible();
  await page.keyboard.press('p');
  await expect(page).toHaveURL(/\/pages$/);
});
