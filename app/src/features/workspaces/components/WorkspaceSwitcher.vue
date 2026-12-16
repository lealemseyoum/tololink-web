<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="ghost" data-test="workspace-switcher">
        <Building2 />
        {{ workspace?.name ?? 'Workspace' }}
        <ChevronDown class="opacity-60" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="min-w-60">
      <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
      <DropdownMenuItem
        v-for="w in workspaces"
        :key="w.id"
        data-test="workspace-option"
        :class="{ 'bg-accent': w.id === store.currentId }"
        @select="store.select(w.id)"
      >
        <div class="flex flex-col">
          <span>{{ w.name }}</span>
          <span class="text-muted-foreground text-xs">{{ roleLabel(w.roles) }}</span>
        </div>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem as-child>
        <RouterLink :to="{ name: 'workspace-new' }"><Plus /> Create workspace</RouterLink>
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>

<script setup lang="ts">
import { Building2, ChevronDown, Plus } from '@lucide/vue';
import { computed } from 'vue';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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
