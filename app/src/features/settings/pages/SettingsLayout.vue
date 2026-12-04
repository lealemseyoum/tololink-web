<template>
  <q-page padding>
    <div class="text-h5 q-mb-md">Settings</div>
    <div class="row q-col-gutter-lg">
      <div class="col-12 col-md-3">
        <q-list dense class="settings-nav" data-test="settings-nav">
          <q-item-label header>Your account</q-item-label>
          <q-item
            v-for="item in accountItems"
            :key="item.to"
            clickable
            :to="{ name: item.to }"
            active-class="text-primary bg-blue-1"
          >
            <q-item-section avatar><q-icon :name="item.icon" /></q-item-section>
            <q-item-section>{{ item.label }}</q-item-section>
          </q-item>
          <template v-if="workspace">
            <q-item-label header class="ellipsis">Workspace: {{ workspace.name }}</q-item-label>
            <q-item
              v-for="item in workspaceItems"
              :key="item.to"
              clickable
              :to="{ name: item.to }"
              active-class="text-primary bg-blue-1"
            >
              <q-item-section avatar><q-icon :name="item.icon" /></q-item-section>
              <q-item-section>{{ item.label }}</q-item-section>
            </q-item>
          </template>
        </q-list>
      </div>
      <div class="col-12 col-md-9" style="max-width: 820px">
        <router-view />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useCurrentWorkspace } from '@/features/workspaces/queries';

const { workspace, can } = useCurrentWorkspace();

const accountItems = [
  { to: 'settings-account', label: 'Profile', icon: 'person' },
  { to: 'settings-security', label: 'Password and 2FA', icon: 'lock' },
  { to: 'settings-sessions', label: 'Devices', icon: 'devices' },
];

const workspaceItems = computed(() => [
  { to: 'settings-workspace', label: 'General', icon: 'tune' },
  { to: 'settings-members', label: 'Members', icon: 'group' },
  ...(can('admin') ? [{ to: 'settings-api-keys', label: 'API keys', icon: 'key' }] : []),
  { to: 'settings-plan', label: 'Plan and billing', icon: 'credit_card' },
]);
</script>

<style scoped>
.settings-nav :deep(.q-item) {
  border-radius: 6px;
}
</style>
