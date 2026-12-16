<template>
  <Card class="gap-0 py-0 shadow-none" data-test="recent-links">
    <div class="flex items-center justify-between p-4">
      <div class="font-medium">Recent links</div>
      <Button as-child variant="ghost" size="sm" class="text-primary">
        <router-link :to="{ name: 'links' }">View all</router-link>
      </Button>
    </div>
    <ul class="divide-y border-t">
      <template v-if="isLoading">
        <li v-for="n in 3" :key="n" class="grid gap-2 p-4">
          <Skeleton class="h-4 w-full" /><Skeleton class="h-4 w-3/5" />
        </li>
      </template>
      <li
        v-for="link in links"
        :key="link.id"
        class="flex items-center gap-2 p-4"
        data-test="recent-link"
      >
        <div class="min-w-0 flex-1">
          <div class="truncate">{{ link.title || displayUrl(link.destination) }}</div>
          <div class="text-primary">{{ displayUrl(link.short_url) }}</div>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          :aria-label="`Copy ${displayUrl(link.short_url)}`"
          @click="copyText(link.short_url, `Copied ${displayUrl(link.short_url)}`)"
        >
          <Copy />
        </Button>
      </li>
      <li
        v-if="!isLoading && !links.length"
        class="text-muted-foreground p-4"
        data-test="recent-empty"
      >
        Your newest links show here. Create one above to get started.
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { Copy } from '@lucide/vue';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { Link } from '@/api/types';
import { copyText } from '@/shared/clipboard';
import { displayUrl } from '@/shared/format';

defineProps<{ links: Link[]; isLoading: boolean }>();
</script>
