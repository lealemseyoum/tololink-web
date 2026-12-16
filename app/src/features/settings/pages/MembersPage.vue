<template>
  <div class="grid gap-6">
    <section>
      <div class="mb-2 flex items-center gap-4">
        <h2 class="text-lg font-medium">Members</h2>
        <div v-if="seatText" class="text-muted-foreground text-xs" data-test="seats">
          {{ seatText }}
        </div>
      </div>
      <Alert v-if="members.isError.value" variant="destructive">
        <AlertDescription>{{ errorMessage(members.error.value) }}</AlertDescription>
      </Alert>
      <Card v-else class="gap-0 divide-y py-0 shadow-none">
        <div v-if="members.isLoading.value" class="p-4"><Skeleton class="h-4 w-full" /></div>
        <div
          v-for="m in members.data.value ?? []"
          :key="m.user_id"
          class="flex items-center gap-3 p-4"
          data-test="member"
        >
          <Avatar class="size-9">
            <AvatarFallback class="bg-accent text-primary">{{ initial(m) }}</AvatarFallback>
          </Avatar>
          <div class="min-w-0 flex-1">
            <div>
              {{ m.display_name || m.email }}
              <span v-if="m.user_id === me?.user_id" class="text-muted-foreground">(you)</span>
            </div>
            <div v-if="m.display_name" class="text-muted-foreground text-xs">{{ m.email }}</div>
          </div>
          <Select
            v-if="canEdit(m)"
            :model-value="roleOf(m) ?? undefined"
            @update:model-value="(r) => changeRole(m, r as Role)"
          >
            <SelectTrigger class="min-w-30" size="sm" aria-label="Role" data-test="member-role">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="o in assignable" :key="o.value" :value="o.value">{{
                o.label
              }}</SelectItem>
            </SelectContent>
          </Select>
          <Badge v-else variant="outline" data-test="member-role-label">{{ roleLabel(m) }}</Badge>
          <DropdownMenu v-if="actionsFor(m).length">
            <DropdownMenuTrigger as-child>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Member actions"
                data-test="member-actions"
              >
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="min-w-50">
              <DropdownMenuItem
                v-for="a in actionsFor(m)"
                :key="a.id"
                :variant="a.danger ? 'destructive' : 'default'"
                :data-test="`member-${a.id}`"
                @select="a.run()"
              >
                {{ a.label }}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </Card>
      <div class="text-muted-foreground mt-2 text-xs">
        Viewers see links, QR codes and analytics. Editors also create and change them. Admins also
        manage members, API keys and settings. The Owner can do everything and hand over ownership.
      </div>
    </section>

    <section v-if="isAdmin">
      <h2 class="mb-2 text-lg font-medium">Invite people</h2>
      <Card class="shadow-none">
        <form novalidate @submit.prevent="onInvite">
          <CardContent class="grid items-start gap-4 sm:grid-cols-12">
            <FormField
              #default="{ id, invalid }"
              label="Email"
              class="sm:col-span-6"
              :error="errors.email"
            >
              <Input
                :id="id"
                v-model="inviteEmail"
                type="email"
                :aria-invalid="invalid"
                data-test="invite-email"
              />
            </FormField>
            <FormField #default="{ id }" label="Role" class="sm:col-span-3">
              <Select v-model="inviteRole">
                <SelectTrigger :id="id" class="w-full" data-test="invite-role"
                  ><SelectValue
                /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="o in assignable" :key="o.value" :value="o.value">{{
                    o.label
                  }}</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <div class="sm:col-span-3 sm:pt-5.5">
              <LoadingButton
                type="submit"
                class="w-full"
                :disabled="seatsFull"
                :loading="mutations.invite.isPending.value"
                data-test="invite-submit"
              >
                Invite
              </LoadingButton>
            </div>
          </CardContent>
          <CardContent v-if="seatsFull" class="text-warning mt-4 text-sm" data-test="seats-full">
            Your plan's member limit is reached (pending invitations count).
            <router-link class="underline" :to="{ name: 'settings-plan' }">See plans</router-link>
          </CardContent>
          <CardContent
            v-else-if="instance.data.value && !instance.data.value.email_delivery"
            class="text-muted-foreground mt-4 text-sm"
          >
            ToloLink doesn't send email yet, so you'll get an invitation link to send yourself.
          </CardContent>
        </form>
      </Card>

      <template v-if="(invitations.data.value ?? []).length">
        <h3 class="mt-4 mb-2 font-medium">Pending invitations</h3>
        <Card class="gap-0 divide-y py-0 shadow-none">
          <div
            v-for="inv in invitations.data.value"
            :key="inv.id"
            class="flex items-center gap-3 p-4"
            data-test="invitation"
          >
            <div class="min-w-0 flex-1">
              <div>{{ inv.email }}</div>
              <div class="text-muted-foreground text-xs">
                {{ inv.roles.map(labelOf).join(', ') }} · expires {{ formatDate(inv.expires_at) }}
              </div>
            </div>
            <Button
              v-if="!instance.data.value?.email_delivery"
              variant="ghost"
              data-test="invitation-relink"
              @click="relink(inv.email, inv.roles)"
            >
              New link
            </Button>
            <Button
              variant="ghost"
              class="text-destructive"
              data-test="invitation-withdraw"
              @click="withdraw(inv.id)"
            >
              Withdraw
            </Button>
          </div>
        </Card>
      </template>
    </section>

    <Dialog v-model:open="linkOpen">
      <DialogContent class="sm:max-w-130" data-test="invite-link-dialog">
        <DialogHeader>
          <DialogTitle>Send this invitation link</DialogTitle>
          <DialogDescription>
            Send it to <b>{{ sentTo }}</b> yourself (chat, SMS or your own email). It works once,
            for 7 days, and only for someone who signs in with that address.
          </DialogDescription>
        </DialogHeader>
        <div class="flex items-center gap-1">
          <Input
            :model-value="inviteLink"
            readonly
            aria-label="Invitation link"
            data-test="invite-link"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Copy link"
            @click="copyText(inviteLink, 'Link copied')"
          >
            <Copy />
          </Button>
        </div>
        <DialogFooter>
          <Button @click="linkOpen = false">Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
</template>

<script setup lang="ts">
import { Copy, MoreVertical } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useValidation } from '@/composables/useValidation';
import { confirmDialog, notify } from '@/lib/dialogs';
import { computed, ref } from 'vue';

import { errorMessage } from '@/api/errors';
import type { WorkspaceMember } from '@/api/types';
import { useMe } from '@/features/auth/queries';
import { useEntitlements } from '@/features/billing/queries';
import { highestRole, ROLE_LABELS, type Role } from '@/features/workspaces/roles';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { copyText } from '@/shared/clipboard';
import { formatDate } from '@/shared/format';

import { useInstance, useInvitations, useMemberMutations, useMembers } from '../queries';

const store = useWorkspaceStore();
const { data: me } = useMe();
const { can } = useCurrentWorkspace();
const isAdmin = computed(() => can('admin'));
const isOwner = computed(() => can('owner'));
const members = useMembers();
const invitations = useInvitations(() => isAdmin.value);
const mutations = useMemberMutations();
const entitlements = useEntitlements();
const instance = useInstance();

type Assignable = Exclude<Role, 'owner'>;
const assignable: { label: string; value: Assignable }[] = [
  { label: 'Admin', value: 'admin' },
  { label: 'Editor', value: 'editor' },
  { label: 'Viewer', value: 'viewer' },
];

const labelOf = (r: string) => ROLE_LABELS[r as Role] ?? r;
const roleOf = (m: WorkspaceMember) => highestRole(m.roles);
const roleLabel = (m: WorkspaceMember) => labelOf(roleOf(m) ?? '');
const initial = (m: WorkspaceMember) => (m.display_name || m.email || '?').charAt(0).toUpperCase();
const isSelf = (m: WorkspaceMember) => m.user_id === me.value?.user_id;

/** Admins change other non-owners' roles; nobody edits the Owner's role (ownership is transferred). */
function canEdit(m: WorkspaceMember) {
  return isAdmin.value && !isSelf(m) && roleOf(m) !== 'owner';
}

// --- seats ---------------------------------------------------------------------------------

const seatLimit = computed(() => entitlements.data.value?.limits['members.max']);
const seatsUsed = computed(
  () => (members.data.value?.length ?? 0) + (invitations.data.value?.length ?? 0),
);
const seatsFull = computed(() => seatLimit.value != null && seatsUsed.value >= seatLimit.value);
const seatText = computed(() => {
  if (!members.data.value || seatLimit.value === undefined) return '';
  return seatLimit.value === null
    ? `${members.data.value.length} members`
    : `${seatsUsed.value} of ${seatLimit.value} seats used`;
});

// --- member actions ------------------------------------------------------------------------

interface Action {
  id: string;
  label: string;
  danger?: boolean;
  run: () => void;
}

function actionsFor(m: WorkspaceMember): Action[] {
  const out: Action[] = [];
  if (isOwner.value && !isSelf(m)) {
    out.push({ id: 'transfer', label: 'Make owner', run: () => transfer(m) });
  }
  if (isAdmin.value && !isSelf(m) && roleOf(m) !== 'owner') {
    out.push({ id: 'remove', label: 'Remove from workspace', danger: true, run: () => remove(m) });
  }
  if (isSelf(m) && roleOf(m) !== 'owner') {
    out.push({ id: 'leave', label: 'Leave workspace', danger: true, run: () => leave(m) });
  }
  return out;
}

function fail(err: unknown) {
  notify({ type: 'negative', message: errorMessage(err) });
}

async function changeRole(m: WorkspaceMember, role: Role) {
  try {
    await mutations.setRole.mutateAsync({ userId: m.user_id, role });
    notify({ message: `${m.display_name || m.email} is now ${labelOf(role)}` });
  } catch (err) {
    fail(err);
  }
}

function confirm(title: string, message: string, ok: string, run: () => Promise<void>) {
  confirmDialog({
    title,
    message,
    ok: { label: ok, destructive: true },
    persistent: true,
  }).onOk(
    () =>
      void (async () => {
        try {
          await run();
        } catch (err) {
          fail(err);
        }
      })(),
  );
}

function transfer(m: WorkspaceMember) {
  confirm(
    'Make owner',
    `${m.display_name || m.email} becomes the Owner of this workspace and you become an Admin. Only the new Owner can undo this.`,
    'Make owner',
    async () => {
      await mutations.transfer.mutateAsync(m.user_id);
      notify({ message: 'Ownership transferred' });
    },
  );
}

function remove(m: WorkspaceMember) {
  confirm(
    'Remove member',
    `${m.display_name || m.email} loses access to this workspace. Their links and QR codes stay.`,
    'Remove',
    async () => {
      await mutations.remove.mutateAsync(m.user_id);
      notify({ message: 'Member removed' });
    },
  );
}

function leave(m: WorkspaceMember) {
  confirm(
    'Leave workspace',
    'You lose access to this workspace until someone invites you again.',
    'Leave',
    async () => {
      await mutations.remove.mutateAsync(m.user_id);
      store.select(null);
      notify({ message: 'You left the workspace' });
      window.location.assign('/');
    },
  );
}

// --- invitations ---------------------------------------------------------------------------

const { errors, validate } = useValidation();
const inviteEmail = ref('');
const inviteRole = ref<Assignable>('editor');
const inviteLink = ref('');
const sentTo = ref('');
const linkOpen = ref(false);

async function inviteAndShow(email: string, role: Assignable) {
  const sent = await mutations.invite.mutateAsync({ email, role });
  if (sent.link) {
    inviteLink.value = sent.link;
    sentTo.value = sent.email;
    linkOpen.value = true;
  } else {
    notify({ type: 'positive', message: `Invitation emailed to ${sent.email}` });
  }
}

function onInvite() {
  if (validate({ email: !/.+@.+\..+/.test(inviteEmail.value || '') && 'Enter an email address' }))
    void sendInvite();
}

async function sendInvite() {
  try {
    await inviteAndShow(inviteEmail.value.trim(), inviteRole.value);
    inviteEmail.value = '';
  } catch (err) {
    fail(err);
  }
}

/** Links can't be shown again (only their hash is stored): a new invitation replaces the old one. */
async function relink(email: string, roles: string[]) {
  const role = highestRole(roles) ?? 'viewer';
  try {
    await inviteAndShow(email, role === 'owner' ? 'admin' : role);
  } catch (err) {
    fail(err);
  }
}

function withdraw(id: string) {
  confirm('Withdraw invitation', 'The invitation link stops working.', 'Withdraw', async () => {
    await mutations.withdraw.mutateAsync(id);
    notify({ message: 'Invitation withdrawn' });
  });
}
</script>
