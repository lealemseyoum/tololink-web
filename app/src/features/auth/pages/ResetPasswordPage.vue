<template>
  <AuthCard title="Choose a new password">
    <div v-if="done" class="grid gap-4" data-test="done">
      Your password is changed and every device is signed out.
      <div>
        <Button as-child><router-link :to="{ name: 'sign-in' }">Sign in</router-link></Button>
      </div>
    </div>
    <form v-else class="grid gap-4" novalidate @submit.prevent="submit">
      <FormField
        #default="{ id, invalid }"
        label="New password"
        hint="At least 12 characters"
        :error="errors.password"
      >
        <Input
          :id="id"
          v-model="password"
          type="password"
          autocomplete="new-password"
          autofocus
          :aria-invalid="invalid"
          data-test="password"
        />
      </FormField>
      <Alert v-if="error" variant="destructive" data-test="error">
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>
      <LoadingButton type="submit" :loading="busy">Set password</LoadingButton>
    </form>
  </AuthCard>
</template>

<script setup lang="ts">
import AuthCard from '@/components/AuthCard.vue';
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useValidation } from '@/composables/useValidation';

import { ref } from 'vue';
import { useRoute } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';

import { resetPassword } from '../api';

const route = useRoute();
const { errors, validate } = useValidation();
const password = ref('');
const done = ref(false);
const busy = ref(false);
const error = ref('');

async function submit() {
  if (
    !validate({
      password: !(password.value && password.value.length >= 12) && 'Use at least 12 characters',
    })
  )
    return;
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
