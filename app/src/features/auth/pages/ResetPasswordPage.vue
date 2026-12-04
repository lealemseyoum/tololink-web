<template>
  <q-card flat bordered class="auth-card">
    <q-card-section>
      <div class="text-h6">Choose a new password</div>
    </q-card-section>
    <q-card-section v-if="done" data-test="done">
      Your password is changed and every device is signed out.
      <div class="q-mt-md">
        <q-btn color="primary" unelevated no-caps label="Sign in" :to="{ name: 'sign-in' }" />
      </div>
    </q-card-section>
    <q-form v-else class="q-gutter-md q-pa-md" @submit="submit">
      <q-input
        v-model="password"
        type="password"
        label="New password"
        autocomplete="new-password"
        outlined
        autofocus
        hint="At least 12 characters"
        :rules="[(v) => (v && v.length >= 12) || 'Use at least 12 characters']"
        data-test="password"
      />
      <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="error">{{
        error
      }}</q-banner>
      <q-btn
        type="submit"
        color="primary"
        unelevated
        class="full-width"
        label="Set password"
        :loading="busy"
      />
    </q-form>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRoute } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';

import { resetPassword } from '../api';

const route = useRoute();
const password = ref('');
const done = ref(false);
const busy = ref(false);
const error = ref('');

async function submit() {
  const token = typeof route.query.token === 'string' ? route.query.token : '';
  busy.value = true;
  error.value = '';
  try {
    await resetPassword(token, password.value);
    done.value = true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 400) {
      error.value = 'This reset link is not valid any more. Ask for a new one.';
    } else if (err instanceof ApiError && err.fieldErrors.length) {
      error.value = err.fieldErrors.map((e) => e.message).join(' ');
    } else {
      error.value = errorMessage(err);
    }
  } finally {
    busy.value = false;
  }
}
</script>
