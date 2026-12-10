import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['editor']);
  api.addLink({ title: 'One', back_half: 'one' });
  api.addLink({ title: 'Two', back_half: 'two' });
  api.addLink({ title: 'Three', back_half: 'three' });
});

test('tagging and archiving several links at once', async ({ page, api }) => {
  await page.goto('/links');
  const rows = page.getByTestId('link-item');
  await expect(rows).toHaveCount(3);
  await rows.filter({ hasText: 'One' }).getByTestId('select-link').click();
  await rows.filter({ hasText: 'Two' }).getByTestId('select-link').click();
  await expect(page.getByTestId('selected-count')).toHaveText('2 selected');

  await page.getByTestId('bulk-tag').click();
  await page.getByRole('dialog').getByRole('textbox').fill('meskel');
  await page.getByRole('button', { name: 'Add tag' }).click();
  await expect(page.getByTestId('selected-count')).toHaveText('0 selected');
  expect(api.links.filter((l) => (l.tags as string[]).includes('meskel'))).toHaveLength(2);

  await page.getByTestId('select-all').click();
  await expect(page.getByTestId('selected-count')).toHaveText('3 selected');
  await page.getByTestId('bulk-archive').click();
  await expect(rows).toHaveCount(0);
  expect(api.links.every((l) => l.archived)).toBe(true);
});

test('exporting selected links as CSV', async ({ page }) => {
  await page.goto('/links');
  await page.getByTestId('select-all').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('bulk-export').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('tololink-links.csv');
});
