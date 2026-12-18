<template>
  <AuthCard title="Create your ToloLink account">
    <div v-if="done" class="grid gap-4" data-test="done">
      <p v-if="instance.data.value?.email_delivery">
        Check <strong>{{ email }}</strong> for an email from ToloLink to confirm your address, then
        sign in.
      </p>
      <p v-else data-test="no-email">
        Your account is created, but ToloLink can't send email yet, so it can't be confirmed and you
        can't sign in. Ask ToloLink support to activate <strong>{{ email }}</strong>.
      </p>
      <Button as-child><router-link :to="signInLink">Go to sign in</router-link></Button>
    </div>

    <form v-else class="grid gap-4" novalidate @submit.prevent="submit">
      <FormField
        #default="{ id, invalid }"
        label="Email"
        :error="errors.email || fieldError('email')"
      >
        <Input
          :id="id"
          v-model="email"
          type="email"
          autocomplete="email"
          autofocus
          :aria-invalid="invalid"
          data-test="email"
        />
      </FormField>
      <FormField
        #default="{ id, invalid }"
        label="Password"
        hint="At least 12 characters"
        :error="errors.password || fieldError('password')"
      >
        <Input
          :id="id"
          v-model="password"
          type="password"
          autocomplete="new-password"
          :aria-invalid="invalid"
          data-test="password"
        />
      </FormField>

      <Alert v-if="error" variant="destructive" data-test="error">
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>

      <LoadingButton type="submit" :loading="registerMutation.isPending.value" data-test="submit">
        Create account
      </LoadingButton>
    </form>

    <template #footer>
      Already have an account?
      <router-link class="text-primary hover:underline" :to="signInLink">Sign in</router-link>
    </template>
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

import { computed, ref } from 'vue';
import { useRoute } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';
import { useInstance } from '@/features/settings/queries';

import { useRegister } from '../queries';

const registerMutation = useRegister();
const { errors, validate } = useValidation();
const instance = useInstance();
const route = useRoute();
/** Keeps `?redirect=` (for example back to an invitation) across sign-up and sign-in. */
const signInLink = computed(() => ({
  name: 'sign-in',
  query: typeof route.query.redirect === 'string' ? { redirect: route.query.redirect } : {},
}));

const email = ref('');
const password = ref('');
const error = ref('');
const apiError = ref<ApiError | null>(null);
const done = ref(false);

function fieldError(field: string): string | undefined {
  return apiError.value?.fieldMessage(field);
}

async function submit() {
  if (
    !validate({
      email: !email.value && 'Enter your email',
      password: !(password.value && password.value.length >= 12) && 'Use at least 12 characters',
    })
  )
    return;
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
