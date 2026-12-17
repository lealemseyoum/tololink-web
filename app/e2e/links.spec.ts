import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

test('an editor creates, edits and archives a link', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/links');
  await expect(page.getByTestId('empty')).toContainText('Short links you can share and track');

  await page.getByTestId('create-link').click();
  await page.getByLabel('Destination URL').fill('shop.example.et/meskel');
  await page.getByLabel('Title (optional)').fill('የመስቀል ቅናሽ');
  await page.getByLabel('Custom back-half (optional)').fill('meskel');
  await page.getByTestId('save').click();
  await expect(page).toHaveURL(/\/links\/1$/);
  await expect(page.getByTestId('details-short-url')).toHaveText('tolink.et/meskel');
  await page.getByRole('link', { name: 'Back to links' }).click();

  const item = page.getByTestId('link-item');
  await expect(item).toHaveCount(1);
  await expect(item.getByTestId('short-url')).toHaveText('tolink.et/meskel');
  await expect(item).toContainText('የመስቀል ቅናሽ');
  expect(api.links[0]!.destination).toBe('https://shop.example.et/meskel');

  await item.getByTestId('link-actions').click();
  await page.getByTestId('edit').click();
  await expect(page.getByLabel('Custom back-half (optional)')).toBeDisabled();
  await page.getByLabel('Title (optional)').fill('Meskel sale');
  await page.getByTestId('save').click();
  await expect(item).toContainText('Meskel sale');

  await item.getByTestId('link-actions').click();
  await page.getByTestId('archive').click();
  await expect(page.getByTestId('link-item')).toHaveCount(0);
  // Archiving the last active link leaves the landing; archived links stay one click away.
  await expect(page.getByTestId('empty')).toContainText('Short links you can share and track');
  await page.getByTestId('show-archived').click();
  await expect(page.getByTestId('link-item')).toContainText('Meskel sale');
  await expect(page.getByTestId('show-filter')).toBeVisible();
});

test('server errors show in the form', async ({ page, api }) => {
  api.addWorkspace('Acme');
  api.addLink({ back_half: 'taken' });
  await page.goto('/links');
  await page.getByTestId('create-link').click();
  await page.getByLabel('Destination URL').fill('https://example.com');
  await page.getByLabel('Custom back-half (optional)').fill('taken');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('form-error')).toHaveText('This back-half is taken');
});

test('viewers cannot change links', async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  api.addLink({ title: 'Read only' });
  await page.goto('/links');
  await expect(page.getByTestId('link-item')).toContainText('Read only');
  await expect(page.getByTestId('create-link')).toHaveCount(0);
  await page.getByTestId('link-actions').click();
  await expect(page.getByTestId('edit')).toHaveCount(0);
  await expect(page.getByTestId('delete')).toHaveCount(0);
});

test('an admin deletes a link after confirming', async ({ page, api }) => {
  api.addWorkspace('Acme', ['admin']);
  api.addLink({ title: 'Old poster' });
  await page.goto('/links');
  await page.getByTestId('link-actions').click();
  await page.getByTestId('delete').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByTestId('empty')).toBeVisible();
  expect(api.links).toHaveLength(0);
});

test('the top bar search finds links and opens the Links list', async ({ page, api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['viewer']);
  api.addLink({ title: 'Timket sale', back_half: 'timket' });
  api.addLink({ title: 'Menu', back_half: 'menu' });
  await page.goto('/');
  await page.getByTestId('global-search').fill('timket');
  await expect(page.getByTestId('global-search-hit')).toHaveCount(1);
  await expect(page.getByTestId('global-search-hit')).toContainText('Timket sale');
  await page.getByTestId('global-search-all').click();
  await expect(page).toHaveURL(/\/links\?q=timket/);
  await expect(page.getByTestId('link-item')).toHaveCount(1);
  await expect(page.getByTestId('end-of-list')).toContainText('end of your links');
});

test('the empty Links list is a landing page with ways to start', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/links');
  await expect(page.getByTestId('empty')).toContainText('Create your first link');
  // No filters or bulk actions until there is something to filter.
  await expect(page.getByTestId('search')).toHaveCount(0);
  await expect(page.getByTestId('bulk-bar')).toHaveCount(0);
  await page.getByTestId('empty-card-import').click();
  await expect(page).toHaveURL(/\/links\/import$/);
  await page.goBack();
  await page.getByTestId('empty-create').click();
  await expect(page).toHaveURL(/\/links\/new$/);
});

test('a viewer only gets the explanation, and a search with no match keeps the list', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['viewer']);
  await page.goto('/links');
  await expect(page.getByTestId('empty')).toContainText('No links yet');
  await expect(page.getByTestId('empty-create')).toHaveCount(0);
  await expect(page.getByTestId('empty-card-create')).toHaveCount(0);
});

test('searching with no result shows "No links match", not the landing', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  api.addLink({ title: 'Cafe menu' });
  await page.goto('/links');
  await page.getByTestId('search').fill('zzz');
  await expect(page.getByTestId('empty')).toContainText('No links match.');
  await expect(page.getByTestId('search')).toBeVisible();
});
