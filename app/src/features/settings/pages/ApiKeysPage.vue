<template>
  <div>
    <div class="row items-center q-mb-sm">
      <div class="text-h6">API keys</div>
      <q-space />
      <q-btn
        v-if="isAdmin"
        color="primary"
        unelevated
        no-caps
        icon="add"
        label="Create key"
        :disable="!allowed"
        data-test="create-key"
        @click="openCreate"
      />
    </div>
    <div class="text-grey-8 q-mb-md">
      Keys let scripts and other systems use this workspace through the ToloLink API. Send the key
      in the <code>X-API-Key</code> header and the workspace id
      <code>{{ store.currentId }}</code> in <code>X-Org-Id</code>.
    </div>

    <q-banner v-if="!isAdmin" rounded class="bg-grey-2"
      >Only Admins and the Owner manage API keys.</q-banner
    >
    <q-banner
      v-else-if="entitlements.data.value && !allowed"
      rounded
      class="bg-blue-1"
      data-test="keys-not-in-plan"
    >
      Your plan doesn't include API keys.
      <router-link :to="{ name: 'settings-plan' }">See plans</router-link>
    </q-banner>

    <q-card v-if="isAdmin && (keys.data.value ?? []).length" flat bordered class="q-mt-md">
      <q-list separator>
        <q-item v-for="k in keys.data.value" :key="k.id" data-test="api-key">
          <q-item-section>
            <q-item-label>
              {{ k.name }}
              <q-badge v-if="k.revoked_at" color="grey-6" class="q-ml-sm" label="Revoked" />
              <q-badge
                v-else-if="expired(k.expires_at)"
                color="grey-6"
                class="q-ml-sm"
                label="Expired"
              />
            </q-item-label>
            <q-item-label caption>{{
              k.scopes.map(scopeLabel).join(', ') || 'No scopes'
            }}</q-item-label>
            <q-item-label caption>
              Created {{ formatDate(k.created_at)
              }}<span v-if="creator(k.created_by)"> by {{ creator(k.created_by) }}</span> ·
              {{ k.last_used_at ? `last used ${formatDateTime(k.last_used_at)}` : 'never used' }}
              <span v-if="k.expires_at"> · expires {{ formatDate(k.expires_at) }}</span>
            </q-item-label>
          </q-item-section>
          <q-item-section v-if="!k.revoked_at" side>
            <q-btn
              flat
              no-caps
              color="negative"
              label="Revoke"
              data-test="revoke-key"
              @click="revoke(k.id, k.name)"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
    <div
      v-else-if="isAdmin && keys.isSuccess.value"
      class="text-grey-7 q-mt-md"
      data-test="no-keys"
    >
      No API keys yet.
    </div>

    <q-dialog v-model="createOpen">
      <q-card style="width: 480px; max-width: 92vw">
        <q-form @submit="create">
          <q-card-section><div class="text-h6">Create an API key</div></q-card-section>
          <q-card-section class="q-gutter-md">
            <q-input
              v-model="name"
              label="Name"
              outlined
              maxlength="100"
              hint="Where the key is used, e.g. CRM import"
              :rules="[(v) => !!(v && v.trim()) || 'Enter a name']"
              data-test="key-name"
            />
            <div>
              <div class="text-subtitle2 q-mb-xs">What the key may do</div>
              <q-option-group
                v-model="scopes"
                :options="API_KEY_SCOPES"
                type="checkbox"
                dense
                data-test="key-scopes"
              />
            </div>
            <q-select
              v-model="expiresIn"
              :options="EXPIRY"
              emit-value
              map-options
              outlined
              label="Expires"
            />
          </q-card-section>
          <q-card-actions align="right">
            <q-btn v-close-popup flat no-caps label="Cancel" />
            <q-btn
              type="submit"
              color="primary"
              unelevated
              no-caps
              label="Create key"
              :disable="!scopes.length"
              :loading="mutations.create.isPending.value"
              data-test="key-create-submit"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </q-dialog>

    <q-dialog v-model="secretOpen" persistent>
      <q-card style="width: 520px; max-width: 92vw" data-test="key-secret-dialog">
        <q-card-section>
          <div class="text-h6">Copy your new key</div>
          <div class="text-grey-8">
            This is the only time it is shown. Store it like a password.
          </div>
        </q-card-section>
        <q-card-section>
          <q-input
            :model-value="secret"
            readonly
            outlined
            dense
            class="text-mono"
            data-test="key-secret"
          >
            <template #append>
              <q-btn
                flat
                round
                dense
                icon="content_copy"
                aria-label="Copy key"
                @click="copyText(secret, 'Key copied')"
              />
            </template>
          </q-input>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn
            color="primary"
            unelevated
            no-caps
            label="Done"
            data-test="key-secret-done"
            @click="closeSecret"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref } from 'vue';

import { errorMessage } from '@/api/errors';
import { isStepUp } from '@/features/auth/reauth';
import { useEntitlements } from '@/features/billing/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { copyText } from '@/shared/clipboard';
import { formatDate, formatDateTime } from '@/shared/format';

import { API_KEY_SCOPES } from '../api';
import { useApiKeyMutations, useApiKeys, useMembers } from '../queries';

const EXPIRY = [
  { label: 'In 30 days', value: 30 },
  { label: 'In 90 days', value: 90 },
  { label: 'In 1 year', value: 365 },
  { label: 'Never', value: null },
];

const $q = useQuasar();
const store = useWorkspaceStore();
const { can } = useCurrentWorkspace();
const isAdmin = computed(() => can('admin'));
const entitlements = useEntitlements();
const allowed = computed(() => !!entitlements.data.value?.capabilities.api_keys);
const keys = useApiKeys(() => isAdmin.value);
const members = useMembers();
const mutations = useApiKeyMutations();

const scopeLabel = (s: string) => API_KEY_SCOPES.find((x) => x.value === s)?.label ?? s;
const creator = (id: string) => {
  const m = members.data.value?.find((x) => x.user_id === id);
  return m ? m.display_name || m.email : null;
};
const expired = (iso: string | null | undefined) => !!iso && Date.parse(iso) < Date.now();

const createOpen = ref(false);
const name = ref('');
const scopes = ref<string[]>([]);
const expiresIn = ref<number | null>(365);
const secret = ref('');
const secretOpen = ref(false);

function openCreate() {
  name.value = '';
  scopes.value = ['links:read', 'links:write'];
  expiresIn.value = 365;
  createOpen.value = true;
}

async function create() {
  try {
    const key = await mutations.create.mutateAsync({
      name: name.value.trim(),
      scopes: scopes.value,
      expires_in_days: expiresIn.value,
    });
    createOpen.value = false;
    secret.value = key.key;
    secretOpen.value = true;
  } catch (err) {
    if (!isStepUp(err)) $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}

function closeSecret() {
  secret.value = '';
  secretOpen.value = false;
}

function revoke(id: string, keyName: string) {
  $q.dialog({
    title: 'Revoke API key',
    message: `Anything using “${keyName}” stops working immediately.`,
    cancel: { flat: true, noCaps: true },
    ok: { label: 'Revoke', color: 'negative', unelevated: true, noCaps: true },
    persistent: true,
  }).onOk(
    () =>
      void (async () => {
        try {
          await mutations.revoke.mutateAsync(id);
          $q.notify({ message: 'Key revoked' });
        } catch (err) {
          $q.notify({ type: 'negative', message: errorMessage(err) });
        }
      })(),
  );
}
</script>
