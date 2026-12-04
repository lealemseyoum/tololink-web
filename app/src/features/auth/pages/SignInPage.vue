<template>
  <q-card flat bordered class="auth-card">
    <q-card-section>
      <div class="text-h6">Sign in to ToloLink</div>
    </q-card-section>

    <q-form v-if="step === 'code'" class="q-gutter-md q-pa-md" @submit="submitCode">
      <div class="text-grey-8">
        Enter the 6-digit code from your authenticator app. Lost your phone? Use one of your
        recovery codes instead.
      </div>
      <q-input
        v-model="code"
        label="Verification code"
        autocomplete="one-time-code"
        outlined
        autofocus
        :rules="[(v) => (v && v.trim().length >= 6) || 'Enter the code']"
        data-test="code"
      />
      <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="error">{{
        error
      }}</q-banner>
      <q-btn
        type="submit"
        color="primary"
        label="Verify"
        class="full-width"
        unelevated
        :loading="verifyMutation.isPending.value"
        data-test="verify"
      />
      <q-btn flat no-caps class="full-width" label="Back" @click="restart" />
    </q-form>

    <q-form v-else class="q-gutter-md q-pa-md" @submit="submit">
      <q-input
        v-model="email"
        type="email"
        label="Email"
        autocomplete="username"
        outlined
        autofocus
        :rules="[(v) => !!v || 'Enter your email']"
        data-test="email"
      />
      <q-input
        v-model="password"
        type="password"
        label="Password"
        autocomplete="current-password"
        outlined
        :rules="[(v) => !!v || 'Enter your password']"
        data-test="password"
      />
      <div class="row items-center">
        <q-checkbox v-model="remember" label="Keep me signed in" />
        <q-space />
        <router-link
          v-if="instance.data.value?.email_delivery"
          :to="{ name: 'forgot-password' }"
          data-test="forgot-link"
          >Forgot password?</router-link
        >
      </div>
      <div
        v-if="instance.data.value && !instance.data.value.email_delivery && forgotHint"
        class="text-caption text-grey-7"
        data-test="forgot-hint"
      >
        Forgot your password? ToloLink can't send reset emails yet. Ask the owner of your workspace
        or ToloLink support to help.
      </div>

      <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="error">{{
        error
      }}</q-banner>

      <q-btn
        type="submit"
        color="primary"
        label="Sign in"
        class="full-width"
        unelevated
        :loading="signInMutation.isPending.value"
        data-test="submit"
      />
    </q-form>

    <q-card-section class="text-center">
      New to ToloLink?
      <router-link
        :to="{
          name: 'register',
          query: typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : {},
        }"
        >Create an account</router-link
      >
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';
import { safeRedirect } from '@/shared/redirect';

import { useInstance } from '@/features/settings/queries';

import { useSignIn, useVerifySecondFactor } from '../queries';

const route = useRoute();
const router = useRouter();
const signInMutation = useSignIn();
const verifyMutation = useVerifySecondFactor();
const instance = useInstance();

const step = ref<'password' | 'code'>('password');
const code = ref('');
/** Shown after a failed attempt, when there is no reset email to offer. */
const forgotHint = ref(false);

const email = ref('');
const password = ref('');
const remember = ref(true);
const error = ref('');

async function submit() {
  error.value = '';
  try {
    const result = await signInMutation.mutateAsync({
      email: email.value.trim(),
      password: password.value,
      remember: remember.value,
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
