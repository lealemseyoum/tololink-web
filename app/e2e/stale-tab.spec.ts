import { expect, test } from './fixtures/fake-api';

test('a tab from before a deploy loads the new version at the next click', async ({
  page,
  api,
}) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['editor']);
  await page.goto('/links');
  await expect(page.getByRole('link', { name: 'Campaigns' })).toBeVisible();
  // The old version's file is gone, once: after the reload the new one is there.
  await page.route('**/CampaignsPage.vue*', (route) => route.abort(), { times: 1 });
  await page.getByRole('link', { name: 'Campaigns' }).click();
  await expect(page.getByRole('heading', { name: 'Campaigns' })).toBeVisible();
  await expect(page).toHaveURL(/\/campaigns$/);
});
