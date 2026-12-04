import { expect, test } from './fixtures/fake-api';

test.beforeEach(({ api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme', ['viewer']);
});

test('the report shows totals, the trend and top links, and filters live in the URL', async ({
  page,
  api,
}) => {
  api.addLink({ title: 'Menu' });
  await page.goto('/analytics');

  await expect(page.getByTestId('kpi-total').getByTestId('kpi-value')).toHaveText('150');
  await expect(page.getByTestId('kpi-total').getByTestId('kpi-change')).toContainText('+25%');
  await expect(page.getByTestId('breakdown-links')).toContainText('Menu');
  await expect(page.getByTestId('breakdown-links')).toContainText('Deleted link #2');
  await expect(page.getByTestId('breakdown-referrers')).toContainText('Direct or unknown');
  await page.getByText('Show as table').click();
  await expect(page.getByTestId('trend-table').locator('tbody tr')).toHaveCount(3);

  // Reports ask in the viewer's time zone.
  expect(api.reportQueries[0]!.params.get('tz')).toBeTruthy();

  await page.getByTestId('period').getByRole('button', { name: '7 days' }).click();
  await expect(page).toHaveURL(/period=7d/);
  await expect.poll(() => api.reportQueries.at(-1)?.params.get('period')).toBe('7d');

  await page.getByTestId('breakdown-links').getByRole('link', { name: 'Menu' }).click();
  await expect(page).toHaveURL(/link_id=1/);
  await expect(page.getByTestId('link-scope')).toContainText('Menu');
  await expect(page.getByTestId('kpi-total').getByTestId('kpi-value')).toHaveText('50');

  // The filters survive a reload.
  await page.reload();
  await expect(page.getByTestId('link-scope')).toContainText('Menu');
});

test('the locations tab names countries', async ({ page }) => {
  await page.goto('/analytics?tab=geography');
  await expect(page.getByTestId('breakdown-countries')).toContainText('Ethiopia');
  await expect(page.getByTestId('breakdown-cities')).toContainText('Addis Ababa, Ethiopia');
});

test('an export is prepared and downloaded', async ({ page }) => {
  await page.goto('/analytics');
  await page.getByTestId('export').click();
  const download = page.waitForEvent('download');
  await page.getByTestId('export-report-xlsx').click();
  expect((await download).suggestedFilename()).toBe('tololink-report.xlsx');
});
