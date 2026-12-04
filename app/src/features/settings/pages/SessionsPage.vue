<template>
  <div>
    <div class="row items-center q-mb-sm">
      <div class="text-h6">Signed-in devices</div>
      <q-space />
      <q-btn
        v-if="others > 0"
        outline
        no-caps
        icon="logout"
        label="Sign out all other devices"
        :loading="mutations.signOutOthers.isPending.value"
        data-test="sign-out-others"
        @click="signOutOthers"
      />
    </div>
    <q-banner v-if="sessions.isError.value" class="bg-red-1 text-negative" rounded>{{
      errorMessage(sessions.error.value)
    }}</q-banner>
    <q-card v-else flat bordered>
      <q-list separator>
        <q-item v-if="sessions.isLoading.value"
          ><q-item-section><q-skeleton type="text" /></q-item-section
        ></q-item>
        <q-item v-for="s in sessions.data.value ?? []" :key="s.id" data-test="session">
          <q-item-section avatar
            ><q-icon :name="s.current ? 'computer' : 'devices_other'"
          /></q-item-section>
          <q-item-section>
            <q-item-label>
              {{ describeUserAgent(s.user_agent) }}
              <q-badge v-if="s.current" color="positive" class="q-ml-sm" label="This device" />
              <q-badge v-if="s.aal >= 2" outline color="grey-7" class="q-ml-sm" label="2-step" />
            </q-item-label>
            <q-item-label caption>
              Signed in {{ formatDateTime(s.created_at)
              }}<span v-if="s.ip"> from {{ s.ip }}</span> · last active
              {{ formatDateTime(s.last_seen_at) }}
            </q-item-label>
          </q-item-section>
          <q-item-section v-if="!s.current" side>
            <q-btn
              flat
              no-caps
              color="negative"
              label="Sign out"
              data-test="revoke-session"
              @click="revoke(s.id)"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed } from 'vue';

import { errorMessage } from '@/api/errors';
import { formatDateTime } from '@/shared/format';
import { describeUserAgent } from '@/shared/userAgent';

import { useSessionMutations, useSessions } from '../queries';

const $q = useQuasar();
const sessions = useSessions();
const mutations = useSessionMutations();
const others = computed(() => (sessions.data.value ?? []).filter((s) => !s.current).length);

async function revoke(id: string) {
  try {
    await mutations.revoke.mutateAsync(id);
    $q.notify({ message: 'Device signed out' });
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}

async function signOutOthers() {
  try {
    await mutations.signOutOthers.mutateAsync();
    $q.notify({ message: 'Other devices signed out' });
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
