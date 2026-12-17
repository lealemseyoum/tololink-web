<template>
  <div class="p-4">
    <div class="mx-auto grid max-w-260 gap-6">
      <header
        class="bg-primary/5 border-border flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-6 sm:p-8"
      >
        <div class="grid gap-1">
          <p class="text-muted-foreground text-sm">Welcome back</p>
          <h1 class="text-2xl leading-tight font-bold sm:text-3xl" data-test="workspace-name">
            {{ workspace?.name }}
          </h1>
          <span class="text-muted-foreground text-sm" data-test="workspace-role">{{
            role ? ROLE_LABELS[role] : ''
          }}</span>
        </div>
      </header>

      <HomeStats />

      <QuickCreateCard :domain="domain" :initial="prefill" />

      <div class="grid gap-4 md:grid-cols-12">
        <div class="md:col-span-7">
          <RecentLinks :links="recent" :is-loading="links.isLoading.value" />
        </div>
        <div class="md:col-span-5">
          <PlanCard />
        </div>
      </div>

      <HomeShortcuts v-if="can('editor')" />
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
import HomeShortcuts from './HomeShortcuts.vue';
import HomeStats from './HomeStats.vue';
import PlanCard from './PlanCard.vue';

const { workspace, role, can } = useCurrentWorkspace();
const route = useRoute();
const router = useRouter();
const prefill = prefillFromQuery(route.query);
if (prefill) void router.replace({ query: { ...route.query, url: undefined, type: undefined } });
const links = useLinks(() => ({}));
const recent = computed(() => links.data.value?.pages[0]?.links.slice(0, 5) ?? []);
const domain = computed(() => recent.value[0]?.domain ?? null);
</script>
