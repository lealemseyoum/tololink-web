import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
});

function addPage(api: { pages: Record<string, unknown>[] }, id: string, title: string) {
  api.pages.push({
    id,
    title,
    slug: title.toLowerCase(),
    page_type: 'link_in_bio',
    state: 'published',
    document: { schema_version: 1, blocks: [] },
    published_document: null,
    version: 1,
    published_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
}

test('create a campaign and add a link, a QR code and a page', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  const menu = api.addLink({ title: 'Menu', destination: 'https://shop.et/menu' });
  const poster = api.addLink({ title: 'Poster link', destination: 'https://shop.et/poster' });
  api.addQr({ title: 'Cafe poster', link_id: poster.id });
  api.addQr({ type: 'text', title: 'Static note' });
  addPage(api, 'p1', 'Abebe');

  await page.goto('/');
  await page.getByRole('link', { name: 'Campaigns' }).click();
  await expect(page.getByTestId('empty')).toBeVisible();

  await page.getByTestId('create-campaign').click();
  await page.getByTestId('campaign-name').fill('Meskel sale');
  await page.getByTestId('campaign-starts').fill('2027-09-30');
  await page.getByTestId('campaign-ends').fill('2027-09-20');
  await page.getByTestId('save').click();
  await expect(page.getByTestId('form-error')).toHaveText('The end date is before the start.');
  await page.getByTestId('campaign-ends').fill('2027-10-10');
  await page.getByTestId('save').click();

  await expect(page).toHaveURL(/\/campaigns\/[\w-]+$/);
  await expect(page.getByTestId('campaign-title')).toHaveText('Meskel sale');
  await expect(page.getByTestId('campaign-status')).toHaveText('Scheduled');
  expect(api.campaigns[0]).toMatchObject({ starts_on: '2027-09-30', ends_on: '2027-10-10' });

  // A link.
  await page.getByTestId('add-link').click();
  await page.getByTestId('link-picker').click();
  await page.getByRole('option', { name: /Menu/ }).click();
  await page.getByTestId('add-members-save').click();
  await expect(page.getByTestId('campaign-link')).toHaveCount(1);
  await expect(page.getByTestId('campaign-link')).toContainText('Menu');
  expect(api.linkCampaign.get(menu.id as number)).toBe(api.campaigns[0]!.id);

  // A QR code joins with its link; static codes aren't offered.
  await page.getByTestId('tab-qr').click();
  await page.getByTestId('add-qr').click();
  await page.getByTestId('members-select').click();
  await expect(page.getByRole('option', { name: /Static note/ })).toHaveCount(0);
  await page.getByRole('option', { name: /Cafe poster/ }).click();
  await page.keyboard.press('Escape');
  await page.getByTestId('add-members-save').click();
  await expect(page.getByTestId('campaign-qr')).toHaveCount(1);
  expect(api.linkCampaign.get(poster.id as number)).toBe(api.campaigns[0]!.id);
  await expect(page.getByTestId('tab-links')).toContainText('Links (2)');

  // A page.
  await page.getByTestId('tab-pages').click();
  await page.getByTestId('add-page').click();
  await page.getByTestId('members-select').click();
  await page.getByRole('option', { name: /Abebe/ }).click();
  await page.keyboard.press('Escape');
  await page.getByTestId('add-members-save').click();
  await expect(page.getByTestId('campaign-page')).toHaveCount(1);
  await expect(page.getByTestId('page-views')).toHaveText('40 views');
  await expect(page.getByTestId('kpi-views').getByTestId('kpi-value')).toHaveText('40');
  await expect(page.getByTestId('kpi-total').getByTestId('kpi-value')).toHaveText('30');

  // Removing a page leaves the page alone.
  await page.getByTestId('remove-page').click();
  await expect(page.getByTestId('campaign-page')).toHaveCount(0);
  expect(api.pages).toHaveLength(1);

  // The list shows counts.
  await page.getByLabel('Back to campaigns').click();
  const row = page.getByTestId('campaign-row');
  await expect(row).toHaveCount(1);
  await expect(row.getByTestId('campaign-links')).toHaveText(/2 links/);
  await expect(row.getByTestId('campaign-pages')).toHaveText(/0 pages/);
});

test('add selected links to a campaign from the links list', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  const a = api.addLink({ title: 'First' });
  const b = api.addLink({ title: 'Second' });
  const timket = api.addCampaign({ name: 'Timket' });

  await page.goto('/links');
  await page.getByTestId('select-all').click();
  await page.getByTestId('bulk-campaign').click();
  await page.getByTestId('campaign-select').click();
  await page.getByRole('option', { name: 'Timket' }).click();
  await page.getByTestId('add-to-campaign-save').click();
  await expect(page.getByText('2 links added to Timket')).toBeVisible();
  expect(api.linkCampaign.get(a.id as number)).toBe(timket.id);
  expect(api.linkCampaign.get(b.id as number)).toBe(timket.id);
});

test('a QR code card adds its code to a new campaign', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  const link = api.addLink({ title: 'Poster' });
  api.addQr({ title: 'Poster code', link_id: link.id });
  api.addQr({ type: 'text', title: 'Note' });

  await page.goto('/qr-codes');
  await expect(page.getByTestId('qr-add-to-campaign')).toHaveCount(1); // only the tracked one
  await page.getByTestId('qr-add-to-campaign').click();
  await page.getByTestId('new-campaign').click();
  await page.getByTestId('campaign-name').fill('Posters');
  await page.getByTestId('save').click();
  await page.getByTestId('add-to-campaign-save').click();
  await expect(page.getByText('QR code added to Posters')).toBeVisible();
  expect(api.linkCampaign.get(link.id as number)).toBe(api.campaigns[0]!.id);
});

test('viewers see campaigns but cannot change them', async ({ page, api }) => {
  api.addWorkspace('Acme', ['viewer']);
  const c = api.addCampaign({ name: 'Read only' });
  await page.goto('/campaigns');
  await expect(page.getByTestId('create-campaign')).toHaveCount(0);
  await page.getByTestId('campaign-row').click();
  await expect(page).toHaveURL(new RegExp(`/campaigns/${c.id as string}$`));
  await expect(page.getByTestId('details-edit')).toHaveCount(0);
  await expect(page.getByTestId('add-link')).toHaveCount(0);
});

test('delete a campaign from its page', async ({ page, api }) => {
  api.addWorkspace('Acme', ['editor']);
  const c = api.addCampaign({ name: 'Old' });
  await page.goto(`/campaigns/${c.id as string}`);
  await page.getByTestId('details-delete').click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page).toHaveURL(/\/campaigns$/);
  expect(api.campaigns).toHaveLength(0);
});

test('the Campaigns landing offers ideas that open the create dialog filled in', async ({
  page,
  api,
}) => {
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/campaigns');
  await expect(page.getByRole('heading', { level: 2 })).toContainText(
    'See how everything you share performs together',
  );
  await expect(page.getByTestId('empty').locator('a')).toHaveCount(6);

  await page.getByTestId('empty-card-sale').click();
  await expect(page.getByTestId('campaign-name')).toHaveValue('Holiday sale');
  await expect(page.getByTestId('campaign-description')).toHaveValue(
    'Offers and posters for the sale.',
  );
  await expect(page).toHaveURL(/\/campaigns$/);

  await page.getByTestId('save').click();
  await expect(page).toHaveURL(/\/campaigns\/[\w-]+$/);
  expect(api.campaigns[0]).toMatchObject({ name: 'Holiday sale' });
});

test('the first-campaign button opens an empty dialog; viewers only get the explanation', async ({
  page,
  api,
}) => {
  const ws = api.addWorkspace('Acme', ['editor']);
  await page.goto('/campaigns');
  await page.getByTestId('empty-create').click();
  await expect(page.getByTestId('campaign-name')).toHaveValue('');
  await page.getByRole('button', { name: 'Cancel' }).click();

  ws.roles = ['viewer'];
  await page.reload();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('No campaigns yet');
  await expect(page.getByTestId('empty-create')).toHaveCount(0);
  await expect(page.getByTestId('empty').locator('a')).toHaveCount(0);
});
