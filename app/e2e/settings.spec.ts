import { expect, PASSWORD, test } from './fixtures/fake-api';

test.describe('account', () => {
  test('signing in with a second factor', async ({ page, api }) => {
    api.addWorkspace('Acme');
    api.mfaEnabled = true;

    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(api.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await page.getByTestId('code').fill('000000');
    await page.getByTestId('verify').click();
    await expect(page.getByTestId('error')).toHaveText('That code is not right or has expired.');

    await page.getByTestId('code').fill('123456');
    await page.getByTestId('verify').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('workspace-name')).toHaveText('Acme');
  });

  test('no reset email: sign-in explains what to do instead', async ({ page, api }) => {
    await page.goto('/sign-in');
    await expect(page.getByTestId('forgot-link')).toHaveCount(0);
    await page.getByLabel('Email').fill(api.email);
    await page.getByLabel('Password').fill('not the password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByTestId('forgot-hint')).toContainText("can't send reset emails yet");
  });

  test('with email, "Forgot password?" leads to the reset request', async ({ page, api }) => {
    api.emailDelivery = true;
    await page.goto('/sign-in');
    await page.getByTestId('forgot-link').click();
    await expect(page).toHaveURL(/\/forgot-password$/);
  });

  test('editing the profile', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/account');
    await page.getByTestId('display-name').fill('ለማ Lemma');
    await page.getByTestId('phone').fill('0911234567');
    await page.getByTestId('save-profile').click();
    await expect(page.getByText('Use international format')).toBeVisible();

    await page.getByTestId('phone').fill('+251911234567');
    await page.getByTestId('save-profile').click();
    await expect(page.getByText('Profile saved')).toBeVisible();
    expect(api.profile.display_name).toBe('ለማ Lemma');
    expect(api.profile.given_name).toBeNull();
  });

  test('changing the password asks to confirm it is you, then retries', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.stepUps = 1;

    await page.goto('/settings/account/security');
    await page.getByTestId('current-password').fill(PASSWORD);
    await page.getByTestId('new-password').fill('a brand new long passphrase');
    await page.getByTestId('change-password').click();

    await expect(page.getByTestId('reauth-dialog')).toBeVisible();
    await page.getByTestId('reauth-password').fill(PASSWORD);
    await page.getByTestId('reauth-submit').click();

    await expect(page.getByText('Password changed')).toBeVisible();
    expect(api.passwordChanges).toBe(1);
    expect(api.signIns).toBe(1);
    // The session from before the confirmation is signed out.
    expect(api.revokedSessions).toEqual(['s-current']);
  });

  test('a wrong current password keeps the user signed in', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/account/security');
    await page.getByTestId('current-password').fill('not my password');
    await page.getByTestId('new-password').fill('a brand new long passphrase');
    await page.getByTestId('change-password').click();
    await expect(page.getByTestId('password-error')).toHaveText(
      'Your current password is not right.',
    );
    await expect(page).toHaveURL(/\/settings\/account\/security$/);
  });

  test('turning on two-step verification shows the recovery codes once', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/account/security');
    await expect(page.getByTestId('mfa-status')).toHaveText('Off');
    await page.getByTestId('mfa-enable').click();
    await expect(page.getByTestId('totp-qr')).toBeVisible();
    await expect(page.getByTestId('totp-secret')).toHaveText('JBSW Y3DP EHPK 3PXP');

    await page.getByTestId('totp-code').fill('123456');
    await page.getByTestId('totp-confirm').click();
    await expect(page.getByTestId('recovery-code')).toHaveText(['rc-one-1111', 'rc-two-2222']);
    await page.getByTestId('codes-saved').click();
    await expect(page.getByTestId('mfa-status')).toHaveText('On: authenticator app');
  });

  test('downloading your data, and deleting the account', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/account/security');
    const download = page.waitForEvent('download');
    await page.getByTestId('download-data').click();
    expect((await download).suggestedFilename()).toBe('my-tololink-data.json');

    await page.getByTestId('delete-account').click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').fill('delete');
    await dialog.getByRole('button', { name: 'Delete my account' }).click();
    await expect(page.getByText('Type "delete my account" exactly')).toBeVisible();
    expect(api.accountDeleted).toBeNull();

    await page.getByTestId('delete-account').click();
    await page.getByRole('dialog').getByRole('textbox').fill('delete my account');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete my account' }).click();
    await expect(page).toHaveURL(/\/sign-in/);
    expect(api.accountDeleted).toBe('delete my account');
  });

  test('signing out another device', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/account/devices');
    await expect(page.getByTestId('session')).toHaveCount(2);
    await expect(page.getByTestId('session').first()).toContainText('Chrome on Linux');
    await page.getByTestId('revoke-session').click();
    await expect(page.getByTestId('session')).toHaveCount(1);
    expect(api.revokedSessions).toEqual(['s-phone']);
  });
});

test.describe('workspace', () => {
  test('renaming the workspace and setting its time zone', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings\/workspace$/);
    const name = page.getByTestId('workspace-name-input');
    await name.fill('Acme Ethiopia');
    await page.getByTestId('save-name').click();
    await expect(page.getByText('Workspace renamed')).toBeVisible();
    await expect(page.getByTestId('workspace-switcher')).toContainText('Acme Ethiopia');

    await page.getByTestId('workspace-tz').click();
    await page.keyboard.type('Nairobi');
    await page.getByRole('option', { name: 'Africa/Nairobi' }).click();
    await page.getByTestId('save-tz').click();
    await expect(page.getByText('Time zone saved')).toBeVisible();
    expect(api.timeZone).toBe('Africa/Nairobi');
  });

  test('viewers see settings read-only', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Shared', ['viewer']);

    await page.goto('/settings/workspace');
    await expect(page.getByTestId('save-name')).toHaveCount(0);
    await expect(page.getByTestId('settings-nav')).not.toContainText('API keys');
  });

  test('inviting without email gives a link to pass on', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.limits['members.max'] = 2;

    await page.goto('/settings/workspace/members');
    await expect(page.getByTestId('member')).toHaveCount(1);
    await expect(page.getByTestId('seats')).toHaveText('1 of 2 seats used');

    await page.getByTestId('invite-email').fill('Bekele@Example.com');
    await page.getByTestId('invite-submit').click();
    await expect(page.getByTestId('invite-link')).toHaveValue(/\/accept-invite\?token=tok-/);
    await page.getByRole('button', { name: 'Done' }).click();

    await expect(page.getByTestId('invitation')).toContainText('bekele@example.com');
    await expect(page.getByTestId('seats')).toHaveText('2 of 2 seats used');
    await expect(page.getByTestId('seats-full')).toBeVisible();

    await page.getByTestId('invitation-withdraw').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Withdraw' }).click();
    await expect(page.getByTestId('invitation')).toHaveCount(0);
  });

  test('changing a member role and removing a member', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.members = [
      { user_id: 'u1', email: api.email, display_name: 'Ada', roles: ['owner'], joined_at: null },
      {
        user_id: 'u2',
        email: 'sam@example.com',
        display_name: 'Sam',
        roles: ['viewer'],
        joined_at: null,
      },
    ];

    await page.goto('/settings/workspace/members');
    await page.getByTestId('member-role').click();
    await page.getByRole('option', { name: 'Editor' }).click();
    await expect(page.getByText('Sam is now Editor')).toBeVisible();
    expect(api.members[1]!.roles).toEqual(['editor']);

    await page.getByTestId('member-actions').last().click();
    await page.getByTestId('member-remove').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByTestId('member')).toHaveCount(1);
  });

  test('making another member the owner uses authkit and demotes the caller to Admin', async ({
    page,
    api,
  }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.members = [
      { user_id: 'u1', email: api.email, display_name: 'Ada', roles: ['owner'], joined_at: null },
      {
        user_id: 'u2',
        email: 'sam@example.com',
        display_name: 'Sam',
        roles: ['admin'],
        joined_at: null,
      },
    ];

    await page.goto('/settings/workspace/members');
    await page.getByTestId('member-actions').last().click();
    await page.getByTestId('member-transfer').click();
    await page.getByRole('dialog').getByRole('button').last().click();
    await expect(page.getByText('Ownership transferred')).toBeVisible();
    expect(api.ownerTransfers).toEqual([{ user_id: 'u2', previous_owner_roles: ['admin'] }]);
  });

  test('API keys need the plan, then show the secret once', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/workspace/api-keys');
    await expect(page.getByTestId('keys-not-in-plan')).toBeVisible();
    await expect(page.getByTestId('create-key')).toBeDisabled();

    api.capabilities.api_keys = true;
    api.stepUps = 1;
    await page.reload();
    await page.getByTestId('create-key').click();
    await page.getByTestId('key-name').fill('CRM import');
    await page.getByTestId('key-create-submit').click();
    await page.getByTestId('reauth-password').fill(PASSWORD);
    await page.getByTestId('reauth-submit').click();

    await expect(page.getByTestId('key-secret')).toHaveValue('sk_test_secret_value');
    await page.getByTestId('key-secret-done').click();
    await expect(page.getByTestId('api-key')).toContainText('CRM import');
    await expect(page.getByTestId('api-key')).toContainText('Read links, Create and edit links');
  });

  test('the plan page shows the plans with their birr prices', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');

    await page.goto('/settings/workspace/plan');
    await expect(page.getByTestId('plan-name')).toHaveText('Free');
    await expect(page.getByTestId('plan-card').first()).toContainText('Your plan');
    const pro = page.getByTestId('plan-card').nth(1);
    await expect(pro.getByTestId('plan-price')).toContainText('1,500.00');
    await expect(pro.getByTestId('plan-price')).toContainText('/ month');
    await page.getByTestId('period').getByText('Yearly').click();
    await expect(pro.getByTestId('plan-price')).toContainText('15,000.00');
    await expect(pro.getByTestId('upgrade')).toContainText('Upgrade for');
    await expect(page.getByTestId('no-payments')).toBeVisible();
  });

  test('upgrading: pay on Chapa, come back, and the plan changes', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.chapaPendingFirst = 1;

    await page.goto('/settings/workspace/plan');
    await page.getByTestId('upgrade').click();

    await expect(page).toHaveURL(/payment=/);
    await expect(page.getByTestId('payment-return')).toHaveAttribute('data-status', 'paid', {
      timeout: 15_000,
    });
    await expect(page.getByTestId('payment-message')).toContainText('Your plan runs until');
    await expect(page.getByTestId('plan-name')).toHaveText('Pro');
    await expect(page.getByTestId('plan-until')).toContainText('Jan 17, 2027');
    await expect(page.getByTestId('payment-status')).toHaveText('Paid');
    // The running plan can be renewed, not swapped.
    await expect(page.getByTestId('upgrade').first()).toContainText('Renew for');

    await page.getByTestId('payment-dismiss').click();
    await expect(page.getByTestId('payment-return')).toBeHidden();
    await expect(page).not.toHaveURL(/payment=/);
  });

  test('a failed or mismatched payment changes nothing', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.chapaPays = 'failed';

    await page.goto('/settings/workspace/plan');
    await page.getByTestId('upgrade').click();
    await expect(page.getByTestId('payment-return')).toHaveAttribute('data-status', 'failed');
    await expect(page.getByTestId('payment-message')).toContainText('failed or was cancelled');
    await expect(page.getByTestId('plan-name')).toHaveText('Free');
    await expect(page.getByTestId('payment-status')).toHaveText('Waiting'); // the invoice is still open
  });

  test('when payments are not set up the page says so', async ({ page, api }) => {
    api.signedIn = true;
    api.addWorkspace('Acme');
    api.noPaymentMethods = true;

    await page.goto('/settings/workspace/plan');
    await expect(page.getByTestId('billing-note')).toContainText("Paying online isn't available");
    await expect(page.getByTestId('upgrade')).toBeDisabled();
  });

  test('another plan running blocks paying for a different one; editors cannot pay', async ({
    page,
    api,
  }) => {
    api.signedIn = true;
    const ws = api.addWorkspace('Acme');
    api.plan = 'business';
    api.planUntil = '2027-03-01T00:00:00Z';
    await page.goto('/settings/workspace/plan');
    await expect(page.getByTestId('upgrade')).toBeDisabled();
    await expect(page.getByTestId('upgrade-blocked')).toContainText('runs until Mar 1, 2027');

    api.plan = 'free';
    api.planUntil = null;
    ws.roles = ['editor'];
    await page.reload();
    await expect(page.getByTestId('upgrade')).toBeDisabled();
    await expect(page.getByTestId('upgrade-admin')).toBeVisible();
    await expect(page.getByTestId('payments')).toHaveCount(0);
  });
});

test.describe('email verification', () => {
  test('a failed sign-in with email on reminds new accounts to confirm their address', async ({
    page,
    api,
  }) => {
    api.emailDelivery = true;
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(api.email);
    await page.getByLabel('Password').fill('not the password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByTestId('unverified-hint')).toContainText('confirmed your address');
    await page.getByTestId('unverified-hint').getByRole('link').click();
    await expect(page).toHaveURL(/\/verify-email$/);
    await expect(page.getByTestId('invalid')).toContainText('Enter the address you registered');
  });

  test('without email a new account is told it needs activating', async ({ page }) => {
    await page.goto('/register');
    await page.getByTestId('email').fill('new@example.com');
    await page.getByLabel('Password').fill('a long enough password');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByTestId('no-email')).toContainText("can't send email yet");
  });

  test('the emailed link confirms the address', async ({ page }) => {
    await page.goto('/verify-email?token=verify-token-0123456789');
    await expect(page.getByTestId('verified')).toBeVisible();
  });

  test('an old link says so and offers a new one', async ({ page, api }) => {
    await page.goto('/verify-email?token=used-already-0123456789');
    await expect(page.getByTestId('invalid')).toContainText('not valid any more');
    await page.getByTestId('email').fill('ada@example.com');
    await page.getByTestId('resend').click();
    await expect(page.getByTestId('resent')).toBeVisible();
    expect(api.verificationResent).toBe('ada@example.com');
  });
});

test.describe('invitations', () => {
  test('signed out: sign in, then accept', async ({ page, api }) => {
    api.addWorkspace('Acme');

    await page.goto('/accept-invite?token=good-token');
    await expect(page.getByTestId('invite-org')).toHaveText('Invited Co');
    await page.getByTestId('invite-sign-in').click();
    await page.getByLabel('Email').fill(api.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/accept-invite\?token=good-token$/);
    await page.getByTestId('invite-accept').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId('workspace-name')).toHaveText('Invited Co');
    await expect(page.getByTestId('workspace-role')).toHaveText('Editor');
  });

  test('a bad link says so', async ({ page }) => {
    await page.goto('/accept-invite?token=used');
    await expect(page.getByTestId('invite-invalid')).toBeVisible();
  });
});
