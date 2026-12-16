<template>
  <Sidebar collapsible="icon">
    <SidebarHeader>
      <div class="flex items-center gap-1" :class="{ 'flex-col': collapsed }">
        <Button
          v-if="can('editor')"
          :size="collapsed ? 'icon' : 'default'"
          :class="collapsed ? '' : 'flex-1'"
          aria-label="Create new"
          data-test="create-new"
          @click="emit('create')"
        >
          <Plus v-if="collapsed" />
          <template v-else>Create new</template>
        </Button>
        <Button
          v-if="!isMobile"
          variant="ghost"
          size="icon-sm"
          :aria-label="collapsed ? 'Expand menu' : 'Collapse menu'"
          data-test="toggle-mini"
          @click="setOpen(!open)"
        >
          <ChevronRight v-if="collapsed" />
          <ChevronLeft v-else />
        </Button>
      </div>
    </SidebarHeader>
    <SidebarContent>
      <SidebarGroup>
        <SidebarMenu>
          <SidebarMenuItem v-for="item in nav" :key="item.to">
            <SidebarMenuButton as-child :tooltip="item.label" :is-active="isActive(item)">
              <RouterLink :to="{ name: item.to }" @click="setOpenMobile(false)">
                <component :is="item.icon" />
                <span>{{ item.label }}</span>
              </RouterLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroup>
    </SidebarContent>
  </Sidebar>
</template>

<script setup lang="ts">
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Globe,
  Home,
  Link as LinkIcon,
  Megaphone,
  Plus,
  QrCode,
  Settings,
} from '@lucide/vue';
import { computed, type Component } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Button } from '@/components/ui/button';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

const emit = defineEmits<{ create: [] }>();
const route = useRoute();
const router = useRouter();
const { can } = useCurrentWorkspace();
const { open, isMobile, setOpen, setOpenMobile } = useSidebar();
const collapsed = computed(() => !isMobile.value && !open.value);

interface NavItem {
  to: string;
  label: string;
  icon: Component;
  exact?: boolean;
}
const nav: NavItem[] = [
  { to: 'home', label: 'Home', icon: Home, exact: true },
  { to: 'links', label: 'Links', icon: LinkIcon },
  { to: 'qr-codes', label: 'QR Codes', icon: QrCode },
  { to: 'pages-list', label: 'Pages', icon: Globe },
  { to: 'analytics', label: 'Analytics', icon: BarChart3 },
  { to: 'campaigns', label: 'Campaigns', icon: Megaphone },
  { to: 'settings', label: 'Settings', icon: Settings },
];
function isActive(item: NavItem): boolean {
  const target = router.resolve({ name: item.to });
  return item.exact
    ? route.path === target.path
    : route.path === target.path || route.path.startsWith(target.path + '/');
}
</script>
