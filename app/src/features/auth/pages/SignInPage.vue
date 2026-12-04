<template>
  <q-card flat bordered class="auth-card">
    <q-card-section>
      <div class="text-h6">Sign in to ToloLink</div>
    </q-card-section>

    <q-form class="q-gutter-md q-pa-md" @submit="submit">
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
      <q-checkbox v-model="remember" label="Keep me signed in" />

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
      <router-link :to="{ name: 'register' }">Create an account</router-link>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';
import { safeRedirect } from '@/shared/redirect';

import { useSignIn } from '../queries';

const route = useRoute();
const router = useRouter();
const signInMutation = useSignIn();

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
      error.value =
        'This account uses two-step verification, which the dashboard does not support yet.';
      return;
    }
    await router.replace(safeRedirect(route.query.redirect));
  } catch (err) {
    error.value =
      err instanceof ApiError && err.code === 'invalid_credentials'
        ? 'That email and password do not match.'
        : errorMessage(err);
  }
}
</script>
