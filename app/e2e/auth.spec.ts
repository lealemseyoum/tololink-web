import { expect, PASSWORD, test } from './fixtures/fake-api';

test('signing in returns to the page the user asked for', async ({ page, api }) => {
  api.addWorkspace('Addis Coffee');

  await page.goto('/links');
  await expect(page).toHaveURL(/\/sign-in\?redirect=(%2F|\/)links$/);

  await page.getByLabel('Email').fill(api.email);
  await page.getByLabel('Password').fill('wrong password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('error')).toHaveText('That email and password do not match.');

  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/links$/);
  await expect(page.getByRole('button', { name: 'Addis Coffee' })).toBeVisible();
});

test('a new user creates a workspace first', async ({ page, api }) => {
  api.signedIn = true;

  await page.goto('/');
  await expect(page).toHaveURL(/\/workspaces\/new$/);
  await page.getByLabel('Workspace name').fill('ቡና Marketing');
  await page.getByRole('button', { name: 'Create workspace' }).click();

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('workspace-name')).toHaveText('ቡና Marketing');
  await expect(page.getByTestId('workspace-role')).toHaveText('Owner');
});

test('switching workspaces scopes requests to the chosen one', async ({ page, api }) => {
  api.signedIn = true;
  const first = api.addWorkspace('First');
  const second = api.addWorkspace('Second', ['viewer']);

  await page.goto('/');
  await expect(page.getByTestId('plan-name')).toHaveText('Free');
  expect(api.workspaceHeaders.at(-1)).toBe(first.id);

  await page.getByTestId('workspace-switcher').click();
  await page.getByTestId('workspace-option').filter({ hasText: 'Second' }).click();
  await expect(page.getByTestId('workspace-name')).toHaveText('Second');
  await expect(page.getByTestId('workspace-role')).toHaveText('Viewer');
  await expect.poll(() => api.workspaceHeaders.at(-1)).toBe(second.id);

  // The choice survives a reload.
  await page.reload();
  await expect(page.getByTestId('workspace-name')).toHaveText('Second');
});

test('signing out ends the session', async ({ page, api }) => {
  api.signedIn = true;
  api.addWorkspace('Acme');

  await page.goto('/');
  await page.getByTestId('account-menu').click();
  await expect(page.getByTestId('user-email')).toHaveText(api.email);
  await page.getByTestId('sign-out').click();

  await expect(page).toHaveURL(/\/sign-in$/);
  expect(api.signedIn).toBe(false);
  await page.goto('/');
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('registration asks the user to confirm their email', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Email').fill('new@example.com');
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('done')).toContainText('new@example.com');
});
