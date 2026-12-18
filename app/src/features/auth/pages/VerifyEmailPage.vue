<template>
  <AuthCard title="Confirm your email">
    <div v-if="state === 'checking'" class="flex items-center gap-2" data-test="checking">
      <Loader2 class="size-4 animate-spin" /> Confirming your address…
    </div>
    <div v-else-if="state === 'done'" class="grid gap-4" data-test="verified">
      Your email address is confirmed. Thank you.
      <div>
        <Button as-child
          ><router-link :to="{ name: 'sign-in' }">Continue to ToloLink</router-link></Button
        >
      </div>
    </div>
    <div v-else-if="resent" data-test="resent">
      If <strong>{{ email }}</strong> needs confirming, we've emailed a new link.
    </div>
    <form v-else class="grid gap-4" novalidate @submit.prevent="resend">
      <Alert variant="destructive" data-test="invalid">
        <AlertDescription>{{ problem }}</AlertDescription>
      </Alert>
      <FormField #default="{ id, invalid }" label="Email" :error="errors.email">
        <Input
          :id="id"
          v-model="email"
          type="email"
          autocomplete="username"
          :aria-invalid="invalid"
          data-test="email"
        />
      </FormField>
      <LoadingButton type="submit" :loading="busy" data-test="resend"
        >Email me a new link</LoadingButton
      >
    </form>
    <template #footer>
      <router-link class="text-primary hover:underline" :to="{ name: 'sign-in' }"
        >Back to sign in</router-link
      >
    </template>
  </AuthCard>
</template>

<script setup lang="ts">
import { Loader2 } from '@lucide/vue';

import AuthCard from '@/components/AuthCard.vue';
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useValidation } from '@/composables/useValidation';

import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';

import { resendVerification, verifyEmail } from '../api';

/**
 * The page authkit's verification email links to (`?token=`). The token is used up by the POST made here, not by
 * opening the link, so a mail scanner that fetches the page does not spend it.
 */
const route = useRoute();
const { errors, validate } = useValidation();
const state = ref<'checking' | 'done' | 'failed'>('checking');
const problem = ref('');
const email = ref('');
const resent = ref(false);
const busy = ref(false);

onMounted(async () => {
  const token = typeof route.query.token === 'string' ? route.query.token : '';
  if (!token) {
    // Opened without a link (from the sign-in page): just ask for a new one.
    problem.value = 'Enter the address you registered with and we will email you a new link.';
    state.value = 'failed';
    return;
  }
  try {
    await verifyEmail(token);
    state.value = 'done';
  } catch (err) {
    problem.value =
      err instanceof ApiError && (err.status === 400 || err.status === 422)
        ? 'This link is not valid any more: it was used already or has expired. We can send a new one.'
        : errorMessage(err);
    state.value = 'failed';
  }
});

async function resend() {
  if (!validate({ email: !email.value.trim() && 'Enter your email' })) return;
  busy.value = true;
  try {
    await resendVerification(email.value.trim());
    resent.value = true;
  } catch (err) {
    problem.value = errorMessage(err);
  } finally {
    busy.value = false;
  }
}
</script>
