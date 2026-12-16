<template>
  <AuthCard title="Join a workspace" data-test="accept-invite">
    <div v-if="!token || preview.isError.value" data-test="invite-invalid">
      This invitation link is not valid. It may have expired, been used or been withdrawn. Ask the
      person who invited you for a new one.
    </div>
    <Skeleton v-else-if="preview.isLoading.value" class="h-4 w-full" />

    <template v-else-if="preview.data.value">
      <div class="grid gap-3">
        <p>
          You're invited to join
          <strong data-test="invite-org">{{ preview.data.value.org_name }}</strong> as {{ roles }}.
        </p>
        <p class="text-muted-foreground">
          The invitation is for <strong>{{ preview.data.value.email }}</strong>.
        </p>
        <Alert v-if="wrongAccount" data-test="invite-wrong-account">
          <AlertDescription>
            You're signed in as {{ me?.email }}. Sign out and sign in as
            {{ preview.data.value.email }} to accept.
          </AlertDescription>
        </Alert>
        <Alert v-if="error" variant="destructive" data-test="error">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
      </div>
      <div class="flex flex-wrap gap-2">
        <template v-if="me">
          <LoadingButton
            v-if="!wrongAccount"
            :loading="busy"
            data-test="invite-accept"
            @click="accept"
          >
            Accept invitation
          </LoadingButton>
          <Button v-else variant="outline" @click="switchAccount">Sign out</Button>
        </template>
        <template v-else>
          <Button as-child data-test="invite-sign-in">
            <router-link :to="{ name: 'sign-in', query: { redirect: here } }"
              >Sign in to accept</router-link
            >
          </Button>
          <Button as-child variant="ghost">
            <router-link :to="{ name: 'register', query: { redirect: here } }"
              >Create an account</router-link
            >
          </Button>
        </template>
      </div>
    </template>
  </AuthCard>
</template>

<script setup lang="ts">
import AuthCard from '@/components/AuthCard.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { useQuery, useQueryClient } from '@tanstack/vue-query';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import { acceptInvitation, previewInvitation } from '@/features/settings/api';
import { myWorkspacesKey } from '@/features/workspaces/queries';
import { ROLE_LABELS, type Role } from '@/features/workspaces/roles';
import { useWorkspaceStore } from '@/features/workspaces/store';

import { signOut } from '../api';
import { useMe } from '../queries';

const route = useRoute();
const router = useRouter();
const qc = useQueryClient();
const store = useWorkspaceStore();
const { data: me } = useMe();

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''));
const here = computed(() => route.fullPath);
const preview = useQuery({
  queryKey: computed(() => ['invitation', token.value]),
  queryFn: () => previewInvitation(token.value),
  enabled: computed(() => !!token.value),
  retry: false,
});

const roles = computed(() =>
  (preview.data.value?.roles ?? []).map((r) => ROLE_LABELS[r as Role] ?? r).join(', '),
);
const wrongAccount = computed(
  () =>
    !!me.value?.email &&
    !!preview.data.value &&
    me.value.email.toLowerCase() !== preview.data.value.email.toLowerCase(),
);

const busy = ref(false);
const error = ref('');

async function accept() {
  busy.value = true;
  error.value = '';
  try {
    const workspaceId = await acceptInvitation(token.value);
    await qc.invalidateQueries({ queryKey: myWorkspacesKey });
    store.select(workspaceId);
    await router.replace({ name: 'home' });
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    busy.value = false;
  }
}

async function switchAccount() {
  await signOut().catch(() => undefined);
  qc.clear();
  await router.replace({ name: 'sign-in', query: { redirect: here.value } });
}
</script>
