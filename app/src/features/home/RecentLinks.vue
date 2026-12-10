<template>
  <q-card flat bordered data-test="recent-links">
    <q-card-section class="row items-center">
      <div class="text-subtitle1">Recent links</div>
      <q-space />
      <q-btn flat dense no-caps color="primary" label="View all" :to="{ name: 'links' }" />
    </q-card-section>
    <q-list separator>
      <template v-if="isLoading">
        <q-item v-for="n in 3" :key="n">
          <q-item-section
            ><q-skeleton type="text" /><q-skeleton type="text" width="60%"
          /></q-item-section>
        </q-item>
      </template>
      <q-item v-for="link in links" :key="link.id" data-test="recent-link">
        <q-item-section>
          <q-item-label class="ellipsis">{{
            link.title || displayUrl(link.destination)
          }}</q-item-label>
          <q-item-label class="text-primary">{{ displayUrl(link.short_url) }}</q-item-label>
        </q-item-section>
        <q-item-section side>
          <q-btn
            flat
            round
            dense
            icon="content_copy"
            :aria-label="`Copy ${displayUrl(link.short_url)}`"
            @click="copyText(link.short_url, `Copied ${displayUrl(link.short_url)}`)"
          />
        </q-item-section>
      </q-item>
      <q-item v-if="!isLoading && !links.length" data-test="recent-empty">
        <q-item-section class="text-grey-7">
          Your newest links show here. Create one above to get started.
        </q-item-section>
      </q-item>
    </q-list>
  </q-card>
</template>

<script setup lang="ts">
import type { Link } from '@/api/types';
import { copyText } from '@/shared/clipboard';
import { displayUrl } from '@/shared/format';

defineProps<{ links: Link[]; isLoading: boolean }>();
</script>
