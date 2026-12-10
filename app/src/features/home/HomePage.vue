<template>
  <q-page padding>
    <div class="row items-baseline q-mb-md">
      <div class="text-h5" data-test="workspace-name">{{ workspace?.name }}</div>
      <div class="text-body2 text-grey-7 q-ml-sm">
        <span data-test="workspace-role">{{ role ? ROLE_LABELS[role] : '' }}</span>
      </div>
    </div>

    <div class="home-grid">
      <QuickCreateCard :domain="domain" :initial="prefill" class="q-mb-md" />

      <div class="row q-col-gutter-md">
        <div class="col-12 col-md-7">
          <RecentLinks :links="recent" :is-loading="links.isLoading.value" />
        </div>
        <div class="col-12 col-md-5">
          <UsageCard />
        </div>
      </div>
    </div>
  </q-page>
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

<style scoped>
.home-grid {
  max-width: 1040px;
  margin: 0 auto;
}
</style>
