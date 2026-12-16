<template>
  <div>
    <div class="mb-2 flex items-center">
      <h2 class="flex-1 text-lg font-medium">API keys</h2>
      <Button v-if="isAdmin" :disabled="!allowed" data-test="create-key" @click="openCreate">
        <Plus /> Create key
      </Button>
    </div>
    <div class="text-muted-foreground mb-4 text-sm">
      Keys let scripts and other systems use this workspace through the ToloLink API. Send the key
      in the <code>X-API-Key</code> header and the workspace id
      <code>{{ store.currentId }}</code> in <code>X-Org-Id</code>.
    </div>

    <Alert v-if="!isAdmin">
      <AlertDescription>Only Admins and the Owner manage API keys.</AlertDescription>
    </Alert>
    <Alert v-else-if="entitlements.data.value && !allowed" data-test="keys-not-in-plan">
      <AlertDescription>
        Your plan doesn't include API keys.
        <router-link class="text-primary hover:underline" :to="{ name: 'settings-plan' }"
          >See plans</router-link
        >
      </AlertDescription>
    </Alert>

    <Card
      v-if="isAdmin && (keys.data.value ?? []).length"
      class="mt-4 gap-0 divide-y py-0 shadow-none"
    >
      <div
        v-for="k in keys.data.value"
        :key="k.id"
        class="flex items-center gap-3 p-4"
        data-test="api-key"
      >
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            {{ k.name }}
            <Badge v-if="k.revoked_at" variant="secondary">Revoked</Badge>
            <Badge v-else-if="expired(k.expires_at)" variant="secondary">Expired</Badge>
          </div>
          <div class="text-muted-foreground text-xs">
            {{ k.scopes.map(scopeLabel).join(', ') || 'No scopes' }}
          </div>
          <div class="text-muted-foreground text-xs">
            Created {{ formatDate(k.created_at)
            }}<span v-if="creator(k.created_by)"> by {{ creator(k.created_by) }}</span> ·
            {{ k.last_used_at ? `last used ${formatDateTime(k.last_used_at)}` : 'never used' }}
            <span v-if="k.expires_at"> · expires {{ formatDate(k.expires_at) }}</span>
          </div>
        </div>
        <Button
          v-if="!k.revoked_at"
          variant="ghost"
          class="text-destructive"
          data-test="revoke-key"
          @click="revoke(k.id, k.name)"
        >
          Revoke
        </Button>
      </div>
    </Card>
    <div
      v-else-if="isAdmin && keys.isSuccess.value"
      class="text-muted-foreground mt-4"
      data-test="no-keys"
    >
      No API keys yet.
    </div>

    <Dialog v-model:open="createOpen">
      <DialogContent class="sm:max-w-120">
        <DialogHeader>
          <DialogTitle>Create an API key</DialogTitle>
          <DialogDescription class="sr-only"
            >Name the key and choose what it may do.</DialogDescription
          >
        </DialogHeader>
        <form class="grid gap-4" novalidate @submit.prevent="onCreate">
          <FormField
            #default="{ id, invalid }"
            label="Name"
            hint="Where the key is used, e.g. CRM import"
            :error="errors.name"
          >
            <Input
              :id="id"
              v-model="name"
              maxlength="100"
              :aria-invalid="invalid"
              data-test="key-name"
            />
          </FormField>
          <div>
            <div class="mb-1 text-sm font-medium">What the key may do</div>
            <div class="grid gap-2" data-test="key-scopes">
              <label
                v-for="s in API_KEY_SCOPES"
                :key="s.value"
                class="flex items-center gap-2 text-sm"
              >
                <Checkbox
                  :model-value="scopes.includes(s.value)"
                  @update:model-value="toggleScope(s.value, $event === true)"
                />
                {{ s.label }}
              </label>
            </div>
          </div>
          <FormField #default="{ id }" label="Expires">
            <Select
              :model-value="String(expiresIn)"
              @update:model-value="(v) => (expiresIn = v === 'null' ? null : Number(v))"
            >
              <SelectTrigger :id="id" class="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem v-for="o in EXPIRY" :key="String(o.value)" :value="String(o.value)">{{
                  o.label
                }}</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
          <DialogFooter>
            <Button type="button" variant="ghost" @click="createOpen = false">Cancel</Button>
            <LoadingButton
              type="submit"
              :disabled="!scopes.length"
              :loading="mutations.create.isPending.value"
              data-test="key-create-submit"
            >
              Create key
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog :open="secretOpen">
      <DialogContent
        class="sm:max-w-130"
        :show-close-button="false"
        data-test="key-secret-dialog"
        @interact-outside.prevent
        @escape-key-down.prevent
      >
        <DialogHeader>
          <DialogTitle>Copy your new key</DialogTitle>
          <DialogDescription>
            This is the only time it is shown. Store it like a password.
          </DialogDescription>
        </DialogHeader>
        <div class="flex items-center gap-1">
          <Input
            :model-value="secret"
            readonly
            class="text-mono"
            aria-label="New API key"
            data-test="key-secret"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Copy key"
            @click="copyText(secret, 'Key copied')"
          >
            <Copy />
          </Button>
        </div>
        <DialogFooter>
          <Button data-test="key-secret-done" @click="closeSecret">Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { Copy, Plus } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useValidation } from '@/composables/useValidation';
import { confirmDialog, notify } from '@/lib/dialogs';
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

const { errors, validate } = useValidation();
const createOpen = ref(false);
const name = ref('');
const scopes = ref<string[]>([]);
const expiresIn = ref<number | null>(365);
const secret = ref('');
const secretOpen = ref(false);

function toggleScope(scope: string, on: boolean) {
  scopes.value = on ? [...scopes.value, scope] : scopes.value.filter((s) => s !== scope);
}

function onCreate() {
  if (validate({ name: !name.value.trim() && 'Enter a name' })) void create();
}

function openCreate() {
  validate({ name: false });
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
    if (!isStepUp(err)) notify({ type: 'negative', message: errorMessage(err) });
  }
}

function closeSecret() {
  secret.value = '';
  secretOpen.value = false;
}

function revoke(id: string, keyName: string) {
  confirmDialog({
    title: 'Revoke API key',
    message: `Anything using “${keyName}” stops working immediately.`,
    ok: { label: 'Revoke', destructive: true },
    persistent: true,
  }).onOk(
    () =>
      void (async () => {
        try {
          await mutations.revoke.mutateAsync(id);
          notify({ message: 'Key revoked' });
        } catch (err) {
          notify({ type: 'negative', message: errorMessage(err) });
        }
      })(),
  );
}
</script>
