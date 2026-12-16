<template>
  <div class="p-4">
    <div class="mb-4 flex items-baseline gap-2">
      <h1 class="text-2xl font-medium" data-test="workspace-name">{{ workspace?.name }}</h1>
      <span class="text-muted-foreground text-sm" data-test="workspace-role">{{
        role ? ROLE_LABELS[role] : ''
      }}</span>
    </div>

    <div class="mx-auto grid max-w-260 gap-4">
      <QuickCreateCard :domain="domain" :initial="prefill" />

      <div class="grid gap-4 md:grid-cols-12">
        <div class="md:col-span-7">
          <RecentLinks :links="recent" :is-loading="links.isLoading.value" />
        </div>
        <div class="md:col-span-5">
          <UsageCard />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { useLinks } from '@/features/links/queries';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { ROLE_LABELS } from '@/features/workspaces/roles';

import { prefillFromQuery } from './home';
import QuickCreateCard from './QuickCreateCard.vue';
import RecentLinks from './RecentLinks.vue';
import UsageCard from './UsageCard.vue';

const { workspace, role } = useCurrentWorkspace();
const route = useRoute();
const router = useRouter();
const prefill = prefillFromQuery(route.query);
if (prefill) void router.replace({ query: { ...route.query, url: undefined, type: undefined } });
const links = useLinks(() => ({}));
const recent = computed(() => links.data.value?.pages[0]?.links.slice(0, 5) ?? []);
const domain = computed(() => recent.value[0]?.domain ?? null);
</script>
