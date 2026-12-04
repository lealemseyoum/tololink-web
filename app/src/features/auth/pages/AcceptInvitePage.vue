<template>
  <q-card flat bordered class="auth-card" data-test="accept-invite">
    <q-card-section>
      <div class="text-h6">Join a workspace</div>
    </q-card-section>

    <q-card-section v-if="!token || preview.isError.value" data-test="invite-invalid">
      This invitation link is not valid. It may have expired, been used or been withdrawn. Ask the
      person who invited you for a new one.
    </q-card-section>
    <q-card-section v-else-if="preview.isLoading.value"><q-skeleton type="text" /></q-card-section>

    <template v-else-if="preview.data.value">
      <q-card-section>
        <p>
          You're invited to join
          <strong data-test="invite-org">{{ preview.data.value.org_name }}</strong> as {{ roles }}.
        </p>
        <p class="text-grey-8">
          The invitation is for <strong>{{ preview.data.value.email }}</strong>.
        </p>
        <q-banner v-if="wrongAccount" class="bg-orange-1" rounded data-test="invite-wrong-account">
          You're signed in as {{ me?.email }}. Sign out and sign in as
          {{ preview.data.value.email }} to accept.
        </q-banner>
        <q-banner v-if="error" class="bg-red-1 text-negative q-mt-sm" rounded data-test="error">{{
          error
        }}</q-banner>
      </q-card-section>
      <q-card-actions class="q-px-md q-pb-md">
        <template v-if="me">
          <q-btn
            v-if="!wrongAccount"
            color="primary"
            unelevated
            no-caps
            label="Accept invitation"
            :loading="busy"
            data-test="invite-accept"
            @click="accept"
          />
          <q-btn v-else outline no-caps label="Sign out" @click="switchAccount" />
        </template>
        <template v-else>
          <q-btn
            color="primary"
            unelevated
            no-caps
            label="Sign in to accept"
            :to="{ name: 'sign-in', query: { redirect: here } }"
            data-test="invite-sign-in"
          />
          <q-btn
            flat
            no-caps
            label="Create an account"
            :to="{ name: 'register', query: { redirect: here } }"
          />
        </template>
      </q-card-actions>
    </template>
  </q-card>
</template>

<script setup lang="ts">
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
