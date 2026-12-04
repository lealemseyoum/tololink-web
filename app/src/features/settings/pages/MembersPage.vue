<template>
  <div class="q-gutter-y-lg">
    <section>
      <div class="row items-center q-mb-sm">
        <div class="text-h6">Members</div>
        <div v-if="seatText" class="text-caption text-grey-7 q-ml-md" data-test="seats">
          {{ seatText }}
        </div>
      </div>
      <q-banner v-if="members.isError.value" class="bg-red-1 text-negative" rounded>{{
        errorMessage(members.error.value)
      }}</q-banner>
      <q-card v-else flat bordered>
        <q-list separator>
          <q-item v-if="members.isLoading.value"
            ><q-item-section><q-skeleton type="text" /></q-item-section
          ></q-item>
          <q-item v-for="m in members.data.value ?? []" :key="m.user_id" data-test="member">
            <q-item-section avatar>
              <q-avatar color="blue-1" text-color="primary" size="36px">{{ initial(m) }}</q-avatar>
            </q-item-section>
            <q-item-section>
              <q-item-label>
                {{ m.display_name || m.email }}
                <span v-if="m.user_id === me?.user_id" class="text-grey-7">(you)</span>
              </q-item-label>
              <q-item-label v-if="m.display_name" caption>{{ m.email }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-select
                v-if="canEdit(m)"
                :model-value="roleOf(m)"
                :options="assignable"
                emit-value
                map-options
                dense
                outlined
                options-dense
                style="min-width: 120px"
                data-test="member-role"
                @update:model-value="(r: Role) => changeRole(m, r)"
              />
              <q-badge
                v-else
                outline
                color="grey-8"
                :label="roleLabel(m)"
                data-test="member-role-label"
              />
            </q-item-section>
            <q-item-section side>
              <q-btn
                v-if="actionsFor(m).length"
                flat
                round
                dense
                icon="more_vert"
                aria-label="Member actions"
                data-test="member-actions"
              >
                <q-menu>
                  <q-list style="min-width: 200px">
                    <q-item
                      v-for="a in actionsFor(m)"
                      :key="a.id"
                      v-close-popup
                      clickable
                      :class="a.danger ? 'text-negative' : ''"
                      :data-test="`member-${a.id}`"
                      @click="a.run()"
                    >
                      <q-item-section>{{ a.label }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </q-btn>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
      <div class="text-caption text-grey-7 q-mt-sm">
        Viewers see links, QR codes and analytics. Editors also create and change them. Admins also
        manage members, API keys and settings. The Owner can do everything and hand over ownership.
      </div>
    </section>

    <section v-if="isAdmin">
      <div class="text-h6 q-mb-sm">Invite people</div>
      <q-card flat bordered>
        <q-form @submit="sendInvite">
          <q-card-section class="row q-col-gutter-md items-start">
            <div class="col-12 col-sm-6">
              <q-input
                v-model="inviteEmail"
                type="email"
                label="Email"
                outlined
                dense
                :rules="[(v) => /.+@.+\..+/.test(v || '') || 'Enter an email address']"
                data-test="invite-email"
              />
            </div>
            <div class="col-8 col-sm-3">
              <q-select
                v-model="inviteRole"
                :options="assignable"
                emit-value
                map-options
                outlined
                dense
                label="Role"
                data-test="invite-role"
              />
            </div>
            <div class="col-4 col-sm-3">
              <q-btn
                type="submit"
                color="primary"
                unelevated
                no-caps
                class="full-width"
                label="Invite"
                :disable="seatsFull"
                :loading="mutations.invite.isPending.value"
                data-test="invite-submit"
              />
            </div>
          </q-card-section>
          <q-card-section v-if="seatsFull" class="q-pt-none text-warning" data-test="seats-full">
            Your plan's member limit is reached (pending invitations count).
            <router-link :to="{ name: 'settings-plan' }">See plans</router-link>
          </q-card-section>
          <q-card-section
            v-else-if="instance.data.value && !instance.data.value.email_delivery"
            class="q-pt-none text-grey-7"
          >
            ToloLink doesn't send email yet, so you'll get an invitation link to send yourself.
          </q-card-section>
        </q-form>
      </q-card>

      <template v-if="(invitations.data.value ?? []).length">
        <div class="text-subtitle1 q-mt-md q-mb-sm">Pending invitations</div>
        <q-card flat bordered>
          <q-list separator>
            <q-item v-for="inv in invitations.data.value" :key="inv.id" data-test="invitation">
              <q-item-section>
                <q-item-label>{{ inv.email }}</q-item-label>
                <q-item-label caption>
                  {{ inv.roles.map(labelOf).join(', ') }} · expires {{ formatDate(inv.expires_at) }}
                </q-item-label>
              </q-item-section>
              <q-item-section side>
                <div class="row no-wrap">
                  <q-btn
                    v-if="!instance.data.value?.email_delivery"
                    flat
                    no-caps
                    label="New link"
                    data-test="invitation-relink"
                    @click="relink(inv.email, inv.roles)"
                  />
                  <q-btn
                    flat
                    no-caps
                    color="negative"
                    label="Withdraw"
                    data-test="invitation-withdraw"
                    @click="withdraw(inv.id)"
                  />
                </div>
              </q-item-section>
            </q-item>
          </q-list>
        </q-card>
      </template>
    </section>

    <q-dialog v-model="linkOpen">
      <q-card style="width: 520px; max-width: 92vw" data-test="invite-link-dialog">
        <q-card-section>
          <div class="text-h6">Send this invitation link</div>
          <div class="text-grey-8">
            Send it to <b>{{ sentTo }}</b> yourself (chat, SMS or your own email). It works once,
            for 7 days, and only for someone who signs in with that address.
          </div>
        </q-card-section>
        <q-card-section>
          <q-input :model-value="inviteLink" readonly outlined dense data-test="invite-link">
            <template #append>
              <q-btn
                flat
                round
                dense
                icon="content_copy"
                aria-label="Copy link"
                @click="copyText(inviteLink, 'Link copied')"
              />
            </template>
          </q-input>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup color="primary" unelevated no-caps label="Done" />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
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

const $q = useQuasar();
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
  $q.notify({ type: 'negative', message: errorMessage(err) });
}

async function changeRole(m: WorkspaceMember, role: Role) {
  try {
    await mutations.setRole.mutateAsync({ userId: m.user_id, role });
    $q.notify({ message: `${m.display_name || m.email} is now ${labelOf(role)}` });
  } catch (err) {
    fail(err);
  }
}

function confirm(title: string, message: string, ok: string, run: () => Promise<void>) {
  $q.dialog({
    title,
    message,
    cancel: { flat: true, noCaps: true },
    ok: { label: ok, color: 'negative', unelevated: true, noCaps: true },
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
      $q.notify({ message: 'Ownership transferred' });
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
      $q.notify({ message: 'Member removed' });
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
      $q.notify({ message: 'You left the workspace' });
      window.location.assign('/');
    },
  );
}

// --- invitations ---------------------------------------------------------------------------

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
    $q.notify({ type: 'positive', message: `Invitation emailed to ${sent.email}` });
  }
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
    $q.notify({ message: 'Invitation withdrawn' });
  });
}
</script>
