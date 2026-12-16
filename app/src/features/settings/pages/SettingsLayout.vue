<template>
  <div class="p-4">
    <h1 class="mb-4 text-2xl font-medium">Settings</h1>
    <div class="grid gap-6 md:grid-cols-12">
      <nav class="md:col-span-3" data-test="settings-nav">
        <div class="text-muted-foreground px-2 py-1 text-xs font-medium">Your account</div>
        <ul class="grid gap-0.5">
          <li v-for="item in accountItems" :key="item.to">
            <router-link
              :to="{ name: item.to }"
              class="hover:bg-accent flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
              active-class="bg-accent text-primary"
            >
              <component :is="item.icon" class="size-4" />{{ item.label }}
            </router-link>
          </li>
        </ul>
        <template v-if="workspace">
          <div class="text-muted-foreground mt-3 truncate px-2 py-1 text-xs font-medium">
            Workspace: {{ workspace.name }}
          </div>
          <ul class="grid gap-0.5">
            <li v-for="item in workspaceItems" :key="item.to">
              <router-link
                :to="{ name: item.to }"
                class="hover:bg-accent flex items-center gap-2 rounded-md px-2 py-1.5 text-sm"
                active-class="bg-accent text-primary"
              >
                <component :is="item.icon" class="size-4" />{{ item.label }}
              </router-link>
            </li>
          </ul>
        </template>
      </nav>
      <div class="max-w-205 md:col-span-9">
        <router-view />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  CreditCard,
  KeyRound,
  Lock,
  MonitorSmartphone,
  SlidersHorizontal,
  User,
  Users,
} from '@lucide/vue';
import { computed } from 'vue';

import { useCurrentWorkspace } from '@/features/workspaces/queries';

const { workspace, can } = useCurrentWorkspace();

const accountItems = [
  { to: 'settings-account', label: 'Profile', icon: User },
  { to: 'settings-security', label: 'Password and 2FA', icon: Lock },
  { to: 'settings-sessions', label: 'Devices', icon: MonitorSmartphone },
];

const workspaceItems = computed(() => [
  { to: 'settings-workspace', label: 'General', icon: SlidersHorizontal },
  { to: 'settings-members', label: 'Members', icon: Users },
  ...(can('admin') ? [{ to: 'settings-api-keys', label: 'API keys', icon: KeyRound }] : []),
  { to: 'settings-plan', label: 'Plan and billing', icon: CreditCard },
]);
</script>
