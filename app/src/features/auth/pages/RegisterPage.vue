<template>
  <q-card flat bordered class="auth-card">
    <q-card-section>
      <div class="text-h6">Create your ToloLink account</div>
    </q-card-section>

    <q-card-section v-if="done" data-test="done">
      <p>
        Check <strong>{{ email }}</strong> for an email from ToloLink to confirm your address, then
        sign in.
      </p>
      <q-btn color="primary" unelevated label="Go to sign in" :to="{ name: 'sign-in' }" />
    </q-card-section>

    <q-form v-else class="q-gutter-md q-pa-md" @submit="submit">
      <q-input
        v-model="email"
        type="email"
        label="Email"
        autocomplete="email"
        outlined
        autofocus
        :rules="[(v) => !!v || 'Enter your email']"
        :error="!!fieldError('email')"
        :error-message="fieldError('email')"
        data-test="email"
      />
      <q-input
        v-model="password"
        type="password"
        label="Password"
        autocomplete="new-password"
        outlined
        hint="At least 12 characters"
        :rules="[(v) => (v && v.length >= 12) || 'Use at least 12 characters']"
        :error="!!fieldError('password')"
        :error-message="fieldError('password')"
        data-test="password"
      />

      <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="error">{{
        error
      }}</q-banner>

      <q-btn
        type="submit"
        color="primary"
        label="Create account"
        class="full-width"
        unelevated
        :loading="registerMutation.isPending.value"
        data-test="submit"
      />
    </q-form>

    <q-card-section class="text-center">
      Already have an account?
      <router-link :to="{ name: 'sign-in' }">Sign in</router-link>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';

import { useRegister } from '../queries';

const registerMutation = useRegister();

const email = ref('');
const password = ref('');
const error = ref('');
const apiError = ref<ApiError | null>(null);
const done = ref(false);

function fieldError(field: string): string | undefined {
  return apiError.value?.fieldMessage(field);
}

async function submit() {
  error.value = '';
  apiError.value = null;
  try {
    await registerMutation.mutateAsync({ email: email.value.trim(), password: password.value });
    done.value = true;
  } catch (err) {
    if (err instanceof ApiError) {
      apiError.value = err;
      // Weak-password rules come back without a field name; show them under the password.
      const unnamed = err.fieldErrors.filter((e) => !e.field).map((e) => e.message);
      error.value = unnamed.length ? unnamed.join(' ') : err.fieldErrors.length ? '' : err.message;
    } else {
      error.value = errorMessage(err);
    }
  }
}
</script>
