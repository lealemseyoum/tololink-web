<template>
  <Dialog :open="reauthState.open" @update:open="onToggle">
    <DialogContent
      class="sm:max-w-100"
      :show-close-button="false"
      data-test="reauth-dialog"
      @interact-outside.prevent
      @escape-key-down.prevent
    >
      <DialogHeader>
        <DialogTitle>Confirm it's you</DialogTitle>
        <DialogDescription>
          {{
            step === 'password'
              ? 'Enter your password to continue.'
              : 'Enter the code from your authenticator app, or a recovery code.'
          }}
        </DialogDescription>
      </DialogHeader>

      <form class="grid gap-4" @submit.prevent="submit">
        <Input
          v-if="step === 'password'"
          v-model="password"
          type="password"
          aria-label="Password"
          autocomplete="current-password"
          autofocus
          data-test="reauth-password"
        />
        <Input
          v-else
          v-model="code"
          aria-label="Verification code"
          autocomplete="one-time-code"
          inputmode="text"
          autofocus
          data-test="reauth-code"
        />
        <Alert v-if="error" variant="destructive" data-test="reauth-error">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="cancel">Cancel</Button>
          <LoadingButton
            type="submit"
            :loading="busy"
            :disabled="step === 'password' ? !password : code.trim().length < 6"
            data-test="reauth-submit"
          >
            Continue
          </LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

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
