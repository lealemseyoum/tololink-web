<template>
  <div class="q-gutter-y-lg">
    <section>
      <div class="text-h6 q-mb-sm">Password</div>
      <q-card flat bordered>
        <q-form ref="passwordForm" @submit="savePassword">
          <q-card-section class="q-gutter-md">
            <q-input
              v-model="currentPassword"
              type="password"
              label="Current password"
              autocomplete="current-password"
              outlined
              :rules="[(v) => !!v || 'Enter your current password']"
              data-test="current-password"
            />
            <q-input
              v-model="newPassword"
              type="password"
              label="New password"
              autocomplete="new-password"
              outlined
              hint="At least 12 characters. A few unrelated words work well."
              :rules="[(v) => (v && v.length >= 12) || 'Use at least 12 characters']"
              data-test="new-password"
            />
            <q-banner
              v-if="passwordError"
              class="bg-red-1 text-negative"
              rounded
              data-test="password-error"
              >{{ passwordError }}</q-banner
            >
          </q-card-section>
          <q-card-actions class="q-px-md q-pb-md">
            <q-btn
              type="submit"
              color="primary"
              unelevated
              no-caps
              label="Change password"
              :loading="changePassword.isPending.value"
              data-test="change-password"
            />
            <span class="text-caption text-grey-7 q-ml-md"
              >Your other devices will be signed out.</span
            >
          </q-card-actions>
        </q-form>
      </q-card>
    </section>

    <section>
      <div class="text-h6 q-mb-sm">Two-step verification</div>
      <q-card flat bordered>
        <q-card-section v-if="mfa.isLoading.value"><q-skeleton type="text" /></q-card-section>
        <q-card-section v-else-if="mfa.isError.value" class="text-negative">{{
          errorMessage(mfa.error.value)
        }}</q-card-section>

        <template v-else-if="enrollment">
          <q-card-section>
            <div class="text-subtitle1 q-mb-sm">Set up your authenticator app</div>
            <ol class="q-pl-md q-my-none">
              <li>
                Open an authenticator app such as Google Authenticator, Microsoft Authenticator or
                1Password.
              </li>
              <li>Scan this QR code, or enter the key by hand.</li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
          </q-card-section>
          <q-card-section class="row q-col-gutter-md items-center">
            <div v-if="qrUrl" class="col-auto">
              <img
                :src="qrUrl"
                alt="QR code for your authenticator app"
                width="180"
                height="180"
                data-test="totp-qr"
              />
            </div>
            <div class="col">
              <div class="text-caption text-grey-7">Key</div>
              <div
                class="text-mono text-body1 q-mb-md"
                style="word-break: break-all"
                data-test="totp-secret"
              >
                {{ groupedSecret }}
              </div>
              <q-form class="row q-col-gutter-sm items-start" @submit="confirm">
                <div class="col-12 col-sm-6">
                  <q-input
                    v-model="enrolCode"
                    label="6-digit code"
                    autocomplete="one-time-code"
                    inputmode="numeric"
                    outlined
                    dense
                    maxlength="6"
                    data-test="totp-code"
                  />
                </div>
                <div class="col-auto">
                  <q-btn
                    type="submit"
                    color="primary"
                    unelevated
                    no-caps
                    label="Turn on"
                    :loading="mutations.confirm.isPending.value"
                    :disable="enrolCode.trim().length !== 6"
                    data-test="totp-confirm"
                  />
                  <q-btn flat no-caps label="Cancel" @click="cancelEnrollment" />
                </div>
              </q-form>
            </div>
          </q-card-section>
        </template>

        <template v-else-if="mfa.data.value?.enabled">
          <q-card-section class="row items-center">
            <q-icon name="verified_user" color="positive" size="md" class="q-mr-md" />
            <div class="col">
              <div class="text-body1" data-test="mfa-status">On: authenticator app</div>
              <div class="text-caption text-grey-7">
                {{ mfa.data.value.recovery_codes_left }} unused recovery codes.
              </div>
            </div>
          </q-card-section>
          <q-card-actions class="q-px-md q-pb-md">
            <q-btn
              outline
              no-caps
              label="New recovery codes"
              data-test="regenerate-codes"
              @click="askCode('regenerate')"
            />
            <q-btn
              flat
              no-caps
              color="negative"
              label="Turn off"
              data-test="mfa-disable"
              @click="askCode('disable')"
            />
          </q-card-actions>
        </template>

        <template v-else>
          <q-card-section class="row items-center">
            <q-icon name="shield" color="grey-6" size="md" class="q-mr-md" />
            <div class="col">
              <div class="text-body1" data-test="mfa-status">Off</div>
              <div class="text-caption text-grey-7">
                Ask for a code from your phone when you sign in, so a stolen password is not enough.
              </div>
            </div>
          </q-card-section>
          <q-card-actions class="q-px-md q-pb-md">
            <q-btn
              color="primary"
              unelevated
              no-caps
              label="Set up authenticator app"
              :loading="mutations.begin.isPending.value"
              data-test="mfa-enable"
              @click="begin"
            />
          </q-card-actions>
        </template>
      </q-card>
    </section>

    <RecoveryCodesDialog v-model="codesOpen" :codes="recoveryCodes" />
  </div>
</template>

<script setup lang="ts">
import { type QForm, useQuasar } from 'quasar';
import { computed, onBeforeUnmount, ref } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import { isStepUp } from '@/features/auth/reauth';

import RecoveryCodesDialog from '../components/RecoveryCodesDialog.vue';
import type { TotpEnrollment } from '../api';
import { useChangePassword, useMfa, useMfaMutations } from '../queries';

const $q = useQuasar();

// --- password ------------------------------------------------------------------------------

const passwordForm = ref<QForm | null>(null);
const currentPassword = ref('');
const newPassword = ref('');
const passwordError = ref('');
const changePassword = useChangePassword();

async function savePassword() {
  passwordError.value = '';
  try {
    await changePassword.mutateAsync({ current: currentPassword.value, next: newPassword.value });
    currentPassword.value = '';
    newPassword.value = '';
    passwordForm.value?.resetValidation();
    $q.notify({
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
  $q.notify({ type: 'negative', message });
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
    $q.notify({ type: 'positive', message: 'Two-step verification is on' });
  } catch (err) {
    notifyError(err);
  }
}

function askCode(action: 'disable' | 'regenerate') {
  $q.dialog({
    title: action === 'disable' ? 'Turn off two-step verification' : 'New recovery codes',
    message:
      action === 'disable'
        ? 'Enter a code from your authenticator app, or a recovery code. Your other devices will be signed out.'
        : 'Enter a code from your authenticator app. Your old recovery codes stop working.',
    prompt: { model: '', type: 'text', outlined: true },
    cancel: { flat: true, noCaps: true },
    ok: {
      label: action === 'disable' ? 'Turn off' : 'Create new codes',
      color: action === 'disable' ? 'negative' : 'primary',
      unelevated: true,
      noCaps: true,
    },
    persistent: true,
  }).onOk(
    (code: string) =>
      void (async () => {
        try {
          if (action === 'disable') {
            await mutations.disable.mutateAsync(code.trim());
            $q.notify({ message: 'Two-step verification is off' });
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
