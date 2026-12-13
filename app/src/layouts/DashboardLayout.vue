<template>
  <q-layout view="hHh Lpr lFf">
    <q-header bordered class="bg-white text-grey-9">
      <q-toolbar>
        <q-btn flat dense round icon="menu" aria-label="Menu" @click="drawer = !drawer" />
        <q-toolbar-title shrink class="text-primary text-weight-bold">ToloLink</q-toolbar-title>
        <div class="col row justify-center q-px-md">
          <GlobalSearch v-if="$q.screen.gt.xs" />
        </div>
        <WorkspaceSwitcher />
        <q-btn flat round icon="account_circle" aria-label="Account" data-test="account-menu">
          <q-menu>
            <q-list style="min-width: 220px">
              <q-item>
                <q-item-section>
                  <q-item-label caption>Signed in as</q-item-label>
                  <q-item-label data-test="user-email">{{ me?.email }}</q-item-label>
                </q-item-section>
              </q-item>
              <q-separator />
              <q-item v-close-popup clickable :to="{ name: 'settings-account' }">
                <q-item-section avatar><q-icon name="person" /></q-item-section>
                <q-item-section>Account settings</q-item-section>
              </q-item>
              <q-item v-close-popup clickable data-test="sign-out" @click="doSignOut">
                <q-item-section avatar><q-icon name="logout" /></q-item-section>
                <q-item-section>Sign out</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </q-toolbar>
    </q-header>

    <q-drawer v-model="drawer" show-if-above bordered :width="232" :mini="mini" :mini-width="64">
      <div class="q-pa-sm row items-center no-wrap">
        <q-btn
          v-if="can('editor')"
          color="primary"
          unelevated
          no-caps
          :icon="mini ? 'add' : undefined"
          :label="mini ? undefined : 'Create new'"
          :class="mini ? '' : 'col'"
          aria-label="Create new"
          data-test="create-new"
          @click="createOpen = true"
        />
        <q-btn
          v-if="$q.screen.gt.sm"
          flat
          dense
          round
          size="sm"
          class="q-ml-xs"
          :icon="mini ? 'chevron_right' : 'chevron_left'"
          :aria-label="mini ? 'Expand menu' : 'Collapse menu'"
          data-test="toggle-mini"
          @click="mini = !mini"
        />
      </div>
      <q-list padding>
        <q-item
          v-for="item in nav"
          :key="item.to"
          v-ripple
          clickable
          :to="{ name: item.to }"
          :exact="item.exact ?? false"
          active-class="text-primary bg-blue-1"
        >
          <q-item-section avatar><q-icon :name="item.icon" /></q-item-section>
          <q-item-section>{{ item.label }}</q-item-section>
          <q-tooltip v-if="mini" anchor="center right" self="center left">{{
            item.label
          }}</q-tooltip>
        </q-item>
      </q-list>
    </q-drawer>

    <q-page-container>
      <router-view />
    </q-page-container>

    <CreateNewDialog v-model="createOpen" @choose="openCreate" />
    <ReauthDialog />
  </q-layout>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { createRoute, shortcutKind, type CreateKind } from '@/features/create/createNew';
import CreateNewDialog from '@/features/create/CreateNewDialog.vue';
import ReauthDialog from '@/features/auth/components/ReauthDialog.vue';
import GlobalSearch from '@/features/search/GlobalSearch.vue';
import { useMe, useSignOut } from '@/features/auth/queries';
import WorkspaceSwitcher from '@/features/workspaces/components/WorkspaceSwitcher.vue';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

const $q = useQuasar();
const router = useRouter();
const { can } = useCurrentWorkspace();
const drawer = ref(false);
const MINI_KEY = 'tololink.drawerMini';
const mini = ref(localStorage.getItem(MINI_KEY) === '1');
watch(mini, (v) => localStorage.setItem(MINI_KEY, v ? '1' : '0'));

const createOpen = ref(false);
function openCreate(kind: CreateKind) {
  createOpen.value = false;
  void router.push(createRoute(kind));
}
function onKeydown(event: KeyboardEvent) {
  if (!can('editor')) return;
  const kind = shortcutKind(event);
  if (!kind) return;
  event.preventDefault();
  openCreate(kind);
}
onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
const { data: me } = useMe();
const signOut = useSignOut();

const nav: { to: string; label: string; icon: string; exact?: boolean }[] = [
  { to: 'home', label: 'Home', icon: 'home', exact: true },
  { to: 'links', label: 'Links', icon: 'link' },
  { to: 'qr-codes', label: 'QR Codes', icon: 'qr_code_2' },
  { to: 'pages-list', label: 'Pages', icon: 'web' },
  { to: 'analytics', label: 'Analytics', icon: 'insights' },
  { to: 'campaigns', label: 'Campaigns', icon: 'campaign' },
  { to: 'settings', label: 'Settings', icon: 'settings' },
];

async function doSignOut() {
  try {
    await signOut.mutateAsync();
  } finally {
    await router.replace({ name: 'sign-in' });
  }
}
</script>
