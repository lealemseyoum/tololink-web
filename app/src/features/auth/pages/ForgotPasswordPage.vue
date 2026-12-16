<template>
  <AuthCard title="Reset your password">
    <div v-if="instance.data.value && !instance.data.value.email_delivery" data-test="no-email">
      ToloLink can't send reset emails yet. Ask the owner of your workspace or ToloLink support to
      help you get back in.
    </div>
    <div v-else-if="sent" data-test="sent">
      If an account exists for <strong>{{ email }}</strong>, we've emailed a link to reset the
      password. The link works for a short time.
    </div>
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
      <Alert v-if="error" variant="destructive"
        ><AlertDescription>{{ error }}</AlertDescription></Alert
      >
      <LoadingButton type="submit" :loading="busy">Email me a link</LoadingButton>
    </form>
    <template #footer>
      <router-link class="text-primary hover:underline" :to="{ name: 'sign-in' }"
        >Back to sign in</router-link
      >
    </template>
  </AuthCard>
</template>

<script setup lang="ts">
import AuthCard from '@/components/AuthCard.vue';
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { useValidation } from '@/composables/useValidation';

import { ref } from 'vue';

import { errorMessage } from '@/api/errors';
import { useInstance } from '@/features/settings/queries';

import { forgotPassword } from '../api';

const instance = useInstance();
const { errors, validate } = useValidation();
const email = ref('');
const sent = ref(false);
const busy = ref(false);
const error = ref('');

async function submit() {
  if (!validate({ email: !email.value && 'Enter your email' })) return;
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
