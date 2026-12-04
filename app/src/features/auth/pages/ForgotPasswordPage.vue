<template>
  <q-card flat bordered class="auth-card">
    <q-card-section>
      <div class="text-h6">Reset your password</div>
    </q-card-section>
    <q-card-section
      v-if="instance.data.value && !instance.data.value.email_delivery"
      data-test="no-email"
    >
      ToloLink can't send reset emails yet. Ask the owner of your workspace or ToloLink support to
      help you get back in.
    </q-card-section>
    <q-card-section v-else-if="sent" data-test="sent">
      If an account exists for <strong>{{ email }}</strong>, we've emailed a link to reset the
      password. The link works for a short time.
    </q-card-section>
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
      <q-banner v-if="error" class="bg-red-1 text-negative" rounded>{{ error }}</q-banner>
      <q-btn
        type="submit"
        color="primary"
        unelevated
        class="full-width"
        label="Email me a link"
        :loading="busy"
      />
    </q-form>
    <q-card-section class="text-center">
      <router-link :to="{ name: 'sign-in' }">Back to sign in</router-link>
    </q-card-section>
  </q-card>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import { errorMessage } from '@/api/errors';
import { useInstance } from '@/features/settings/queries';

import { forgotPassword } from '../api';

const instance = useInstance();
const email = ref('');
const sent = ref(false);
const busy = ref(false);
const error = ref('');

async function submit() {
  busy.value = true;
  error.value = '';
  try {
    await forgotPassword(email.value.trim());
    sent.value = true;
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    busy.value = false;
  }
}
</script>
