import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['editor']);
});

test('a link with phone destinations and parameter passing', async ({ page, api }) => {
  await page.goto('/links/new');
  await page.getByTestId('destination').fill('shop.example.et/order');
  await page.getByTestId('mobile-destinations').click();
  await page.getByTestId('ios-destination').fill('apps.apple.com/app/id1');
  await page.getByTestId('forward-query').click();
  await page.getByText('UTM and custom parameters').click();
  await page.getByTestId('utm-sms').click();
  await page.getByTestId('save').click();

  await expect(page.getByTestId('details-ios')).toContainText('https://apps.apple.com/app/id1');
  await expect(page.getByTestId('details-android')).toHaveCount(0);
  await expect(page.getByTestId('details-forward')).toBeVisible();
  expect(api.links[0]).toMatchObject({
    ios_destination: 'https://apps.apple.com/app/id1',
    forward_query: true,
    utm: { source: 'sms', medium: 'sms' },
  });
});

test('a product code checks the GTIN and shows its print size', async ({ page, api }) => {
  await page.goto('/qr-codes/new');
  await page.getByRole('button', { name: 'Product (GS1)' }).click();
  await page.getByTestId('save').click();
  await expect(page.getByText('Enter the GTIN')).toBeVisible();
  await page.getByTestId('content-gtin').fill('9506000134353');
  await expect(page.getByText('last digit')).toBeVisible();
  await page.getByTestId('content-gtin').fill('9506000134352');
  await expect(page.getByText('last digit')).toHaveCount(0);
  await page.getByTestId('content-lot').fill('LOT7');
  await page.getByTestId('qr-destination').fill('shop.example.et/coffee');
  await page.getByTestId('save').click();

  const card = page.getByTestId('qr-card');
  await expect(card).toContainText('gs1.et/01/09506000134352/10/LOT7');
  await expect(card.getByTestId('print-size')).toHaveText('Print 14 mm or wider');
  expect(api.links[0]).toMatchObject({ destination: 'https://shop.example.et/coffee' });
});

test('a product link without a code gets a product code again', async ({ page, api }) => {
  const link = api.addLink({ kind: 'gs1', short_url: 'https://gs1.et/01/09506000134352' });
  await page.goto(`/qr-codes/new?link_id=${link.id as number}`);
  await expect(page.getByTestId('product-link')).toContainText('gs1.et/01/09506000134352');
  await expect(page.getByTestId('content-gtin')).toHaveCount(0);
  await page.getByTestId('save').click();
  await expect(page.getByTestId('qr-card')).toHaveCount(1);
  expect(api.qrCodes[0]).toMatchObject({ type: 'gs1_digital_link', link_id: link.id });
});

test('a large import goes in batches and its results can be downloaded', async ({ page, api }) => {
  api.limits['links.per_month'] = 3000;
  const rows = Array.from({ length: 230 }, (_, i) => `https://shop.example.et/${i},r${i}`);
  await page.goto('/links/import');
  await page.getByTestId('import-file').setInputFiles({
    name: 'sms.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(['long_url,external_id', ...rows].join('\n')),
  });
  await page.getByTestId('import-start').click();
  await expect(page.getByTestId('import-summary')).toHaveText('230 links imported.');
  expect(api.bulkSizes).toEqual([100, 100, 30]);
  const download = page.waitForEvent('download');
  await page.getByTestId('import-download').click();
  expect((await download).suggestedFilename()).toBe('sms-results.csv');
});

test('import keeps a back-half column and reports a reserved one', async ({ page }) => {
  await page.goto('/links/import');
  const rows = ['url,back_half,Created', 'a.et,abebe-sale,1', 'b.et,telebirr,1'];
  await page.getByTestId('import-file').setInputFiles({
    name: 'links.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(rows.join('\n')),
  });
  await expect(page.getByTestId('import-row').first()).toContainText('abebe-sale');
  await expect(page.getByTestId('import-unused')).toHaveText('Column not used: Created');
  await page.getByTestId('import-start').click();
  await expect(page.getByTestId('import-summary')).toHaveText('1 link imported, 1 not imported.');
  await expect(page.getByTestId('import-failed')).toContainText('reserved');
});

test('all UTM fields and custom parameters, saved as a template too', async ({ page, api }) => {
  await page.goto('/links/new');
  await page.getByTestId('destination').fill('shop.example.et/order');
  await page.getByText('UTM and custom parameters').click();
  await expect(page.getByTestId('utm-marketing_tactic')).toHaveCount(0);
  await page.getByTestId('utm-more').click();
  await page.getByTestId('utm-marketing_tactic').fill('remarketing');
  await page.getByTestId('param-add').click();
  await page.getByTestId('param-name').fill('utm_source');
  await expect(page.getByTestId('param-error')).toContainText('has its own field');
  await page.getByTestId('save').click();
  expect(api.links).toHaveLength(0);
  await page.getByTestId('param-name').fill('ref');
  await page.getByTestId('param-value').fill('Partner-7');
  await page.getByTestId('param-add').click();
  await page.getByTestId('param-name').nth(1).fill('affiliate_id');

  await page.getByTestId('utm-template-save').click();
  await page.getByRole('dialog').getByRole('textbox').fill('Partner');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByTestId('utm-template')).toBeVisible();
  const params = { ref: 'Partner-7', affiliate_id: null };
  expect(api.utmTemplates[0]).toMatchObject({ name: 'Partner', params });

  await page.getByTestId('save').click();
  await expect(page.getByTestId('details-params')).toContainText('ref = Partner-7');
  await expect(page.getByTestId('details-utm')).toContainText('marketing_tactic = remarketing');
  expect(api.links[0]).toMatchObject({ utm: { marketing_tactic: 'remarketing' }, params });
});

test('reserved names and locked features say so', async ({ page, api }) => {
  api.capabilities['links.custom_params'] = false;
  api.capabilities['links.bulk'] = false;
  await page.goto('/links/new');
  await page.getByTestId('destination').fill('shop.example.et/order');
  await page.getByTestId('back-half').fill('Telebirr');
  await expect(page.getByText('is reserved')).toBeVisible();
  await page.getByTestId('back-half').fill('abebe-shop');
  await expect(page.getByText('is reserved')).toHaveCount(0);
  await page.getByText('UTM and custom parameters').click();
  await expect(page.getByTestId('plan-badge')).toHaveText('Paid plans');
  await page.getByTestId('param-add').click();
  await page.getByTestId('param-name').fill('ref');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('upgrade-title')).toHaveText('Custom parameters are on paid plans');
  await page.goto('/links/import');
  await expect(page.getByTestId('import-locked')).toBeVisible();
});
