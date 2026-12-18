<template>
  <div class="grid gap-6">
    <section>
      <h2 class="mb-2 text-lg font-medium">Password</h2>
      <Card class="shadow-none">
        <form novalidate @submit.prevent="onSavePassword">
          <CardContent class="grid gap-4">
            <FormField #default="{ id, invalid }" label="Current password" :error="errors.current">
              <Input
                :id="id"
                v-model="currentPassword"
                type="password"
                autocomplete="current-password"
                :aria-invalid="invalid"
                data-test="current-password"
              />
            </FormField>
            <FormField
              #default="{ id, invalid }"
              label="New password"
              hint="At least 12 characters. A few unrelated words work well."
              :error="errors.next"
            >
              <Input
                :id="id"
                v-model="newPassword"
                type="password"
                autocomplete="new-password"
                :aria-invalid="invalid"
                data-test="new-password"
              />
            </FormField>
            <Alert v-if="passwordError" variant="destructive" data-test="password-error">
              <AlertDescription>{{ passwordError }}</AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter class="mt-4 gap-4">
            <LoadingButton
              type="submit"
              :loading="changePassword.isPending.value"
              data-test="change-password"
            >
              Change password
            </LoadingButton>
            <span class="text-muted-foreground text-xs"
              >Your other devices will be signed out.</span
            >
          </CardFooter>
        </form>
      </Card>
    </section>

    <section>
      <h2 class="mb-2 text-lg font-medium">Two-step verification</h2>
      <Card class="shadow-none">
        <CardContent v-if="mfa.isLoading.value"><Skeleton class="h-4 w-full" /></CardContent>
        <CardContent v-else-if="mfa.isError.value" class="text-destructive">{{
          errorMessage(mfa.error.value)
        }}</CardContent>

        <template v-else-if="enrollment">
          <CardContent>
            <div class="mb-2 font-medium">Set up your authenticator app</div>
            <ol class="list-decimal pl-5 text-sm">
              <li>
                Open an authenticator app such as Google Authenticator, Microsoft Authenticator or
                1Password.
              </li>
              <li>Scan this QR code, or enter the key by hand.</li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
          </CardContent>
          <CardContent class="flex flex-wrap items-center gap-4">
            <img
              v-if="qrUrl"
              :src="qrUrl"
              alt="QR code for your authenticator app"
              width="180"
              height="180"
              data-test="totp-qr"
            />
            <div class="min-w-0 flex-1">
              <div class="text-muted-foreground text-xs">Key</div>
              <div class="text-mono mb-4 text-base break-all" data-test="totp-secret">
                {{ groupedSecret }}
              </div>
              <form class="flex flex-wrap items-end gap-2" @submit.prevent="confirm">
                <FormField #default="{ id }" label="6-digit code" class="w-48">
                  <Input
                    :id="id"
                    v-model="enrolCode"
                    autocomplete="one-time-code"
                    inputmode="numeric"
                    maxlength="6"
                    data-test="totp-code"
                  />
                </FormField>
                <LoadingButton
                  type="submit"
                  :loading="mutations.confirm.isPending.value"
                  :disabled="enrolCode.trim().length !== 6"
                  data-test="totp-confirm"
                >
                  Turn on
                </LoadingButton>
                <Button type="button" variant="ghost" @click="cancelEnrollment">Cancel</Button>
              </form>
            </div>
          </CardContent>
        </template>

        <template v-else-if="mfa.data.value?.enabled">
          <CardContent class="flex items-center gap-4">
            <ShieldCheck class="text-success size-7" />
            <div class="flex-1">
              <div data-test="mfa-status">On: authenticator app</div>
              <div class="text-muted-foreground text-xs">
                {{ mfa.data.value.recovery_codes_left }} unused recovery codes.
              </div>
            </div>
          </CardContent>
          <CardFooter class="mt-4 gap-2">
            <Button variant="outline" data-test="regenerate-codes" @click="askCode('regenerate')">
              New recovery codes
            </Button>
            <Button
              variant="ghost"
              class="text-destructive"
              data-test="mfa-disable"
              @click="askCode('disable')"
            >
              Turn off
            </Button>
          </CardFooter>
        </template>

        <template v-else>
          <CardContent class="flex items-center gap-4">
            <Shield class="text-muted-foreground size-7" />
            <div class="flex-1">
              <div data-test="mfa-status">Off</div>
              <div class="text-muted-foreground text-xs">
                Ask for a code from your phone when you sign in, so a stolen password is not enough.
              </div>
            </div>
          </CardContent>
          <CardFooter class="mt-4">
            <LoadingButton
              :loading="mutations.begin.isPending.value"
              data-test="mfa-enable"
              @click="begin"
            >
              Set up authenticator app
            </LoadingButton>
          </CardFooter>
        </template>
      </Card>
    </section>

    <RecoveryCodesDialog v-model="codesOpen" :codes="recoveryCodes" />

    <section>
      <h2 class="mb-2 text-lg font-medium">Your data</h2>
      <YourDataCard />
    </section>
  </div>
</template>

<script setup lang="ts">
import { Shield, ShieldCheck } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { useValidation } from '@/composables/useValidation';
import { confirmDialog, notify } from '@/lib/dialogs';
import { computed, onBeforeUnmount, ref } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import { isStepUp } from '@/features/auth/reauth';

import YourDataCard from '../components/YourDataCard.vue';
import RecoveryCodesDialog from '../components/RecoveryCodesDialog.vue';
import type { TotpEnrollment } from '../api';
import { useChangePassword, useMfa, useMfaMutations } from '../queries';

// --- password ------------------------------------------------------------------------------

const { errors, validate, clear } = useValidation();
const currentPassword = ref('');
const newPassword = ref('');
const passwordError = ref('');
const changePassword = useChangePassword();

function onSavePassword() {
  if (
    validate({
      current: !currentPassword.value && 'Enter your current password',
      next: !(newPassword.value && newPassword.value.length >= 12) && 'Use at least 12 characters',
    })
  )
    void savePassword();
}

async function savePassword() {
  passwordError.value = '';
  try {
    await changePassword.mutateAsync({ current: currentPassword.value, next: newPassword.value });
    currentPassword.value = '';
    newPassword.value = '';
    clear();
    notify({
      type: 'positive',
      message: 'Password changed. Your other devices are signed out.',
    });
  } catch (err) {
    if (isStepUp(err)) return;
    if (err instanceof ApiError && err.code === 'invalid_credentials') {
      passwordError.value = 'Your current password is not right.';
    } else if (err instanceof ApiError && err.fieldErrors.length) {
      passwordError.value = err.fieldErrors.map((e) => e.message).join(' ');
    } else {
      passwordError.value = errorMessage(err);
    }
  }
}

// --- two-step verification -----------------------------------------------------------------

const mfa = useMfa();
const mutations = useMfaMutations();
const enrollment = ref<TotpEnrollment | null>(null);
const enrolCode = ref('');
const recoveryCodes = ref<string[]>([]);
const codesOpen = ref(false);
const qrUrl = ref<string | null>(null);

const groupedSecret = computed(
  () => enrollment.value?.secret.replace(/(.{4})/g, '$1 ').trim() ?? '',
);

function setQr(svg: string | undefined) {
  if (qrUrl.value) URL.revokeObjectURL(qrUrl.value);
  qrUrl.value = svg ? URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })) : null;
}
onBeforeUnmount(() => setQr(undefined));

function notifyError(err: unknown) {
  if (isStepUp(err)) return;
  const message =
    err instanceof ApiError && err.code === 'invalid_code'
      ? 'That code is not right or has expired.'
      : errorMessage(err);
  notify({ type: 'negative', message });
}

async function begin() {
  try {
    enrollment.value = await mutations.begin.mutateAsync();
    enrolCode.value = '';
    setQr(enrollment.value.qr_svg);
  } catch (err) {
    notifyError(err);
  }
}

function cancelEnrollment() {
  enrollment.value = null;
  setQr(undefined);
}

function showCodes(codes: string[]) {
  recoveryCodes.value = codes;
  codesOpen.value = true;
}

async function confirm() {
  try {
    const codes = await mutations.confirm.mutateAsync(enrolCode.value.trim());
    cancelEnrollment();
    showCodes(codes);
    notify({ type: 'positive', message: 'Two-step verification is on' });
  } catch (err) {
    notifyError(err);
  }
}

function askCode(action: 'disable' | 'regenerate') {
  confirmDialog({
    title: action === 'disable' ? 'Turn off two-step verification' : 'New recovery codes',
    message:
      action === 'disable'
        ? 'Enter a code from your authenticator app, or a recovery code. Your other devices will be signed out.'
        : 'Enter a code from your authenticator app. Your old recovery codes stop working.',
    prompt: { model: '', type: 'text' },
    ok: {
      label: action === 'disable' ? 'Turn off' : 'Create new codes',
      destructive: action === 'disable',
    },
    persistent: true,
  }).onOk(
    (code: string) =>
      void (async () => {
        try {
          if (action === 'disable') {
            await mutations.disable.mutateAsync(code.trim());
            notify({ message: 'Two-step verification is off' });
          } else {
            showCodes(await mutations.regenerate.mutateAsync(code.trim()));
          }
        } catch (err) {
          notifyError(err);
        }
      })(),
  );
}
</script>
