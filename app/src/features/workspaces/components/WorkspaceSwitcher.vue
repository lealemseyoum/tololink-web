<template>
  <q-btn-dropdown
    flat
    no-caps
    :label="workspace?.name ?? 'Workspace'"
    icon="workspaces"
    data-test="workspace-switcher"
  >
    <q-list style="min-width: 240px">
      <q-item-label header>Workspaces</q-item-label>
      <q-item
        v-for="w in workspaces"
        :key="w.id"
        v-close-popup
        clickable
        :active="w.id === store.currentId"
        data-test="workspace-option"
        @click="store.select(w.id)"
      >
        <q-item-section>
          <q-item-label>{{ w.name }}</q-item-label>
          <q-item-label caption>{{ roleLabel(w.roles) }}</q-item-label>
        </q-item-section>
      </q-item>
      <q-separator />
      <q-item v-close-popup clickable :to="{ name: 'workspace-new' }">
        <q-item-section avatar><q-icon name="add" /></q-item-section>
        <q-item-section>Create workspace</q-item-section>
      </q-item>
    </q-list>
  </q-btn-dropdown>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { useCurrentWorkspace, useMyWorkspaces } from '../queries';
import { highestRole, ROLE_LABELS } from '../roles';
import { useWorkspaceStore } from '../store';

const store = useWorkspaceStore();
const { workspace } = useCurrentWorkspace();
const list = useMyWorkspaces();
const workspaces = computed(() => list.data.value ?? []);

function roleLabel(roles: string[]): string {
  const role = highestRole(roles);
  return role ? ROLE_LABELS[role] : '';
}
</script>
