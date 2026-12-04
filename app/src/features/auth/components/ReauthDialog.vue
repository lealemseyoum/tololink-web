<template>
  <q-dialog :model-value="reauthState.open" persistent @update:model-value="onToggle">
    <q-card style="width: 400px; max-width: 92vw" data-test="reauth-dialog">
      <q-card-section>
        <div class="text-h6">Confirm it's you</div>
        <div class="text-grey-7">
          {{
            step === 'password'
              ? 'Enter your password to continue.'
              : 'Enter the code from your authenticator app, or a recovery code.'
          }}
        </div>
      </q-card-section>

      <q-form @submit="submit">
        <q-card-section class="q-gutter-md">
          <q-input
            v-if="step === 'password'"
            v-model="password"
            type="password"
            label="Password"
            autocomplete="current-password"
            outlined
            autofocus
            data-test="reauth-password"
          />
          <q-input
            v-else
            v-model="code"
            label="Verification code"
            autocomplete="one-time-code"
            inputmode="text"
            outlined
            autofocus
            data-test="reauth-code"
          />
          <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="reauth-error">{{
            error
          }}</q-banner>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn flat no-caps label="Cancel" @click="cancel" />
          <q-btn
            type="submit"
            color="primary"
            unelevated
            no-caps
            label="Continue"
            :loading="busy"
            :disable="step === 'password' ? !password : code.trim().length < 6"
            data-test="reauth-submit"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query';
import { ref, watch } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import { fetchSessions, revokeSession } from '@/features/settings/api';

import { signIn, verifySecondFactor } from '../api';
import { useMe } from '../queries';
import { finishReauth, reauthState } from '../reauth';

const qc = useQueryClient();
const { data: me } = useMe();

const step = ref<'password' | 'code'>('password');
const password = ref('');
const code = ref('');
const error = ref('');
const busy = ref(false);
/** The session the user had before confirming; signed out once the new one exists. */
let previousSession: string | null = null;

watch(
  () => reauthState.open,
  (open) => {
    if (!open) return;
    step.value = 'password';
    password.value = '';
    code.value = '';
    error.value = '';
  },
);

async function currentSessionId(): Promise<string | null> {
  try {
    return (await fetchSessions()).find((s) => s.current)?.id ?? null;
  } catch {
    return null;
  }
}

async function done() {
  // Signing in again started a new session; the old one is no longer needed.
  if (previousSession) await revokeSession(previousSession).catch(() => undefined);
  await qc.invalidateQueries({ queryKey: ['me'] });
  finishReauth(true);
}

async function submit() {
  error.value = '';
  busy.value = true;
  try {
    if (step.value === 'password') {
      previousSession = await currentSessionId();
      const result = await signIn({
        email: me.value?.email ?? '',
        password: password.value,
        remember: true,
      });
      if (result.status === 'second-factor-required') {
        step.value = 'code';
        return;
      }
    } else {
      await verifySecondFactor(code.value.trim());
    }
    await done();
  } catch (err) {
    if (err instanceof ApiError && err.code === 'invalid_credentials') {
      error.value = 'That password is not right.';
    } else if (err instanceof ApiError && err.code === 'invalid_code') {
      error.value = 'That code is not right or has expired.';
    } else {
      error.value = errorMessage(err);
    }
  } finally {
    busy.value = false;
  }
}

function cancel() {
  finishReauth(false);
}

function onToggle(open: boolean) {
  if (!open) cancel();
}
</script>
