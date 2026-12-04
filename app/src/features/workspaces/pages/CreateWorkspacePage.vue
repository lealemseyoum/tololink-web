<template>
  <q-page padding class="row justify-center">
    <q-card flat bordered style="width: 100%; max-width: 480px">
      <q-card-section>
        <div class="text-h6">Create a workspace</div>
        <div class="text-body2 text-grey-8">
          A workspace holds your team's links, QR codes, campaigns and analytics. You will be its
          owner.
        </div>
      </q-card-section>
      <q-form class="q-pa-md q-gutter-md" @submit="submit">
        <q-input
          v-model="name"
          label="Workspace name"
          outlined
          autofocus
          maxlength="200"
          :rules="[(v) => !!v.trim() || 'Give the workspace a name']"
          data-test="name"
        />
        <q-banner v-if="error" class="bg-red-1 text-negative" rounded>{{ error }}</q-banner>
        <q-btn
          type="submit"
          color="primary"
          unelevated
          label="Create workspace"
          :loading="create.isPending.value"
          data-test="submit"
        />
      </q-form>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';

import { useCreateWorkspace } from '../queries';

const router = useRouter();
const create = useCreateWorkspace();
const name = ref('');
const error = ref('');

async function submit() {
  error.value = '';
  try {
    await create.mutateAsync(name.value.trim());
    await router.push({ name: 'home' });
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
