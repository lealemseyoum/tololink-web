<template>
  <AuthCard title="Sign in to ToloLink">
    <form v-if="step === 'code'" class="grid gap-4" novalidate @submit.prevent="submitCode">
      <div class="text-muted-foreground text-sm">
        Enter the 6-digit code from your authenticator app. Lost your phone? Use one of your
        recovery codes instead.
      </div>
      <FormField #default="{ id, invalid }" label="Verification code" :error="errors.code">
        <Input
          :id="id"
          v-model="code"
          autocomplete="one-time-code"
          autofocus
          :aria-invalid="invalid"
          data-test="code"
        />
      </FormField>
      <Alert v-if="error" variant="destructive" data-test="error">
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>
      <LoadingButton type="submit" :loading="verifyMutation.isPending.value" data-test="verify">
        Verify
      </LoadingButton>
      <Button type="button" variant="ghost" @click="restart">Back</Button>
    </form>

    <form v-else class="grid gap-4" novalidate @submit.prevent="submit">
      <FormField #default="{ id, invalid }" label="Email" :error="errors.email">
        <Input
          :id="id"
          v-model="email"
          type="email"
          autocomplete="username"
          autofocus
          :aria-invalid="invalid"
          data-test="email"
        />
      </FormField>
      <FormField #default="{ id, invalid }" label="Password" :error="errors.password">
        <Input
          :id="id"
          v-model="password"
          type="password"
          autocomplete="current-password"
          :aria-invalid="invalid"
          data-test="password"
        />
      </FormField>
      <div class="flex items-center justify-between text-sm">
        <label class="flex items-center gap-2">
          <Checkbox v-model="remember" /> Keep me signed in
        </label>
        <router-link
          v-if="instance.data.value?.email_delivery"
          class="text-primary hover:underline"
          :to="{ name: 'forgot-password' }"
          data-test="forgot-link"
          >Forgot password?</router-link
        >
      </div>
      <div
        v-if="instance.data.value && !instance.data.value.email_delivery && forgotHint"
        class="text-muted-foreground text-xs"
        data-test="forgot-hint"
      >
        Forgot your password? ToloLink can't send reset emails yet. Ask the owner of your workspace
        or ToloLink support to help.
      </div>

      <Alert v-if="error" variant="destructive" data-test="error">
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>
      <div
        v-if="forgotHint && instance.data.value?.email_delivery"
        class="text-muted-foreground text-sm"
        data-test="unverified-hint"
      >
        New account? You can sign in once you've confirmed your address with the link we emailed.
        <router-link class="text-primary hover:underline" :to="{ name: 'verify-email' }"
          >Send it again</router-link
        >
      </div>

      <LoadingButton type="submit" :loading="signInMutation.isPending.value" data-test="submit">
        Sign in
      </LoadingButton>
    </form>

    <template #footer>
      New to ToloLink?
      <router-link
        class="text-primary hover:underline"
        :to="{
          name: 'register',
          query: typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : {},
        }"
        >Create an account</router-link
      >
    </template>
  </AuthCard>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';
import AuthCard from '@/components/AuthCard.vue';
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { useValidation } from '@/composables/useValidation';
import { safeRedirect } from '@/shared/redirect';

import { useInstance } from '@/features/settings/queries';

import { useSignIn, useVerifySecondFactor } from '../queries';

const route = useRoute();
const router = useRouter();
const signInMutation = useSignIn();
const verifyMutation = useVerifySecondFactor();
const instance = useInstance();
const { errors, validate } = useValidation();

const step = ref<'password' | 'code'>('password');
const code = ref('');
/** Shown after a failed attempt, when there is no reset email to offer. */
const forgotHint = ref(false);

const email = ref('');
const password = ref('');
const remember = ref(true);
const error = ref('');

async function submit() {
  if (
    !validate({
      email: !email.value && 'Enter your email',
      password: !password.value && 'Enter your password',
    })
  )
    return;
  error.value = '';
  try {
    const result = await signInMutation.mutateAsync({
      email: email.value.trim(),
      password: password.value,
      remember: remember.value === true,
    });
    if (result.status === 'second-factor-required') {
      step.value = 'code';
      code.value = '';
      return;
    }
    await router.replace(safeRedirect(route.query.redirect));
  } catch (err) {
    const wrong = err instanceof ApiError && err.code === 'invalid_credentials';
    forgotHint.value = wrong;
    error.value = wrong ? 'That email and password do not match.' : errorMessage(err);
  }
}

async function submitCode() {
  if (!validate({ code: !(code.value && code.value.trim().length >= 6) && 'Enter the code' }))
    return;
  error.value = '';
  try {
    await verifyMutation.mutateAsync(code.value.trim());
    await router.replace(safeRedirect(route.query.redirect));
  } catch (err) {
    if (err instanceof ApiError && err.code === 'invalid_code') {
      error.value = 'That code is not right or has expired.';
    } else if (err instanceof ApiError && err.status === 400) {
      // The sign-in challenge expired or ran out of attempts: start over.
      restart();
      error.value = 'Please sign in again.';
    } else {
      error.value = errorMessage(err);
    }
  }
}

function restart() {
  error.value = '';
  step.value = 'password';
  code.value = '';
  password.value = '';
}
</script>
