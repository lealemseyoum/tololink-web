<template>
  <SidebarProvider v-model:open="open" class="bg-background">
    <AppSidebar @create="createOpen = true" />

    <SidebarInset>
      <header class="bg-background sticky top-0 z-10 flex h-14 items-center gap-2 border-b px-3">
        <SidebarTrigger v-if="!isDesktop" aria-label="Menu" />
        <div class="text-primary text-lg font-bold">ToloLink</div>
        <div class="flex flex-1 justify-center px-4">
          <GlobalSearch v-if="wide" />
        </div>
        <WorkspaceSwitcher />
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button variant="ghost" size="icon" aria-label="Account" data-test="account-menu">
              <CircleUser class="size-6" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" class="min-w-56">
            <DropdownMenuLabel class="font-normal">
              <div class="text-muted-foreground text-xs">Signed in as</div>
              <div data-test="user-email">{{ me?.email }}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem as-child>
              <RouterLink :to="{ name: 'settings-account' }"><User /> Account settings</RouterLink>
            </DropdownMenuItem>
            <DropdownMenuItem data-test="sign-out" @select="doSignOut">
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>
      <router-view />
    </SidebarInset>

    <CreateNewDialog v-model="createOpen" @choose="openCreate" />
    <ReauthDialog />
  </SidebarProvider>
</template>

<script setup lang="ts">
import { CircleUser, LogOut, User } from '@lucide/vue';
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import AppSidebar from './AppSidebar.vue';
import { createRoute, shortcutKind, type CreateKind } from '@/features/create/createNew';
import CreateNewDialog from '@/features/create/CreateNewDialog.vue';
import ReauthDialog from '@/features/auth/components/ReauthDialog.vue';
import GlobalSearch from '@/features/search/GlobalSearch.vue';
import { useMe, useSignOut } from '@/features/auth/queries';
import WorkspaceSwitcher from '@/features/workspaces/components/WorkspaceSwitcher.vue';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

const router = useRouter();
const { can } = useCurrentWorkspace();
const breakpoints = useBreakpoints(breakpointsTailwind);
const isDesktop = breakpoints.greaterOrEqual('md');
const wide = breakpoints.greater('sm');

// The sidebar is expanded unless the user collapsed it to icons (remembered).
const MINI_KEY = 'tololink.drawerMini';
const open = ref(localStorage.getItem(MINI_KEY) !== '1');
watch(open, (v) => localStorage.setItem(MINI_KEY, v ? '0' : '1'));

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

async function doSignOut() {
  try {
    await signOut.mutateAsync();
  } finally {
    await router.replace({ name: 'sign-in' });
  }
}
</script>
