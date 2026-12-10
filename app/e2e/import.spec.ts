import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['editor']);
});

const CSV = [
  'Title,Link,Long URL,Tags',
  'Menu,https://bit.ly/menu,https://cafe.example.et/menu,food',
  'Sale,https://bit.ly/taken,shop.example.et/sale,',
  'Broken,https://bit.ly/zz,,',
].join('\n');

test('importing links from another shortener', async ({ page, api }) => {
  api.addLink({ back_half: 'taken' });
  await page.goto('/links');
  await page.getByTestId('import-links').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'export.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(CSV),
  });
  await expect(page.getByTestId('import-count')).toHaveText('2 links ready');
  await expect(page.getByTestId('import-row')).toHaveCount(2);
  await page.getByTestId('import-start').click();

  await expect(page.getByTestId('import-summary')).toHaveText('2 links imported, 1 skipped.');
  await expect(page.getByTestId('import-result')).toContainText('"taken" was taken');
  const menu = api.links.find((l) => l.back_half === 'menu');
  expect(menu).toMatchObject({
    destination: 'https://cafe.example.et/menu',
    title: 'Menu',
    tags: ['food'],
  });
  expect(api.links.some((l) => l.destination === 'https://shop.example.et/sale')).toBe(true);
});

test('a file without a long URL column is explained', async ({ page }) => {
  await page.goto('/links/import');
  await page.getByTestId('import-file').setInputFiles({
    name: 'bad.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('name,link\na,b'),
  });
  await expect(page.getByTestId('import-error')).toContainText('No long URL column');
});
