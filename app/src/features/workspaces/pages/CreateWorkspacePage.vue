<template>
  <div class="flex justify-center p-4">
    <Card class="w-full max-w-120 shadow-none">
      <CardHeader>
        <CardTitle class="text-xl">Create a workspace</CardTitle>
        <CardDescription>
          A workspace holds your team's links, QR codes, campaigns and analytics. You will be its
          owner.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form class="grid gap-4" novalidate @submit.prevent="submit">
          <FormField #default="{ id, invalid }" label="Workspace name" :error="errors.name">
            <Input
              :id="id"
              v-model="name"
              autofocus
              maxlength="200"
              :aria-invalid="invalid"
              data-test="name"
            />
          </FormField>
          <Alert v-if="error" variant="destructive">
            <AlertDescription>{{ error }}</AlertDescription>
          </Alert>
          <div>
            <LoadingButton type="submit" :loading="create.isPending.value" data-test="submit">
              Create workspace
            </LoadingButton>
          </div>
        </form>
      </CardContent>
    </Card>
  </div>
</template>

<script setup lang="ts">
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useValidation } from '@/composables/useValidation';

import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';

import { useCreateWorkspace } from '../queries';

const router = useRouter();
const create = useCreateWorkspace();
const { errors, validate } = useValidation();
const name = ref('');
const error = ref('');

async function submit() {
  if (!validate({ name: !name.value.trim() && 'Give the workspace a name' })) return;
  error.value = '';
  try {
    await create.mutateAsync(name.value.trim());
    await router.push({ name: 'home' });
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
