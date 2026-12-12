<template>
  <q-item class="q-py-md" data-test="link-item" :active="selected" active-class="bg-blue-1">
    <q-item-section side top class="q-pr-sm">
      <q-checkbox
        :model-value="selected"
        dense
        :aria-label="`Select ${link.title || displayUrl(link.short_url)}`"
        data-test="select-link"
        @update:model-value="emit('select', link, $event)"
      />
    </q-item-section>
    <q-item-section>
      <q-item-label class="text-weight-medium ellipsis">
        <router-link
          :to="{ name: 'link-details', params: { id: link.id } }"
          class="text-grey-10 link-title"
          data-test="link-details"
          >{{ link.title || displayUrl(link.destination) }}</router-link
        >
      </q-item-label>
      <q-item-label>
        <a
          :href="link.short_url"
          target="_blank"
          rel="noopener"
          class="text-primary text-weight-medium"
          data-test="short-url"
        >
          {{ displayUrl(link.short_url) }}
        </a>
        <q-btn
          flat
          dense
          round
          size="sm"
          icon="content_copy"
          aria-label="Copy short link"
          @click="copyText(link.short_url, 'Short link copied')"
        />
      </q-item-label>
      <q-item-label caption class="ellipsis">{{ link.destination }}</q-item-label>
      <q-item-label caption class="row items-center q-gutter-xs q-mt-xs">
        <span>{{ formatDate(link.created_at) }}</span>
        <q-badge v-if="link.blocked" color="negative" label="Blocked" />
        <q-badge v-else-if="link.archived" color="grey-7" label="Archived" />
        <q-badge v-else-if="isExpired(link)" color="orange-8" label="Expired" />
        <q-badge
          v-else-if="link.expires_at"
          outline
          color="grey-8"
          :label="`Expires ${formatDate(link.expires_at)}`"
        />
        <q-chip
          v-for="t in link.tags"
          :key="t"
          dense
          size="sm"
          icon="sell"
          class="q-ma-none q-ml-xs"
          >{{ t }}</q-chip
        >
      </q-item-label>
    </q-item-section>

    <q-item-section side>
      <div class="row items-center no-wrap">
        <q-btn v-if="canEdit" flat round icon="edit" aria-label="Edit" @click="emit('edit', link)">
          <q-tooltip>Edit</q-tooltip>
        </q-btn>
        <q-btn
          flat
          round
          icon="qr_code_2"
          aria-label="QR code"
          :to="{ name: 'qr-codes', query: { link_id: link.id } }"
        >
          <q-tooltip>QR code</q-tooltip>
        </q-btn>
        <q-btn
          flat
          round
          icon="insights"
          aria-label="Analytics"
          :to="{ name: 'link-details', params: { id: link.id } }"
        >
          <q-tooltip>Analytics</q-tooltip>
        </q-btn>
        <q-btn flat round icon="more_vert" aria-label="More actions" data-test="link-actions">
          <q-menu auto-close>
            <q-list style="min-width: 200px">
              <q-item v-if="canEdit" clickable data-test="edit" @click="emit('edit', link)">
                <q-item-section avatar><q-icon name="edit" /></q-item-section>
                <q-item-section>Edit</q-item-section>
              </q-item>
              <q-item
                v-if="canEdit"
                clickable
                data-test="add-to-campaign"
                @click="emit('campaign', link)"
              >
                <q-item-section avatar><q-icon name="campaign" /></q-item-section>
                <q-item-section>Add to campaign</q-item-section>
              </q-item>
              <q-item clickable :to="{ name: 'qr-codes', query: { link_id: link.id } }">
                <q-item-section avatar><q-icon name="qr_code_2" /></q-item-section>
                <q-item-section>QR code</q-item-section>
              </q-item>
              <q-item clickable @click="copyText(link.long_url, 'Long URL copied')">
                <q-item-section avatar><q-icon name="link" /></q-item-section>
                <q-item-section>Copy long URL</q-item-section>
              </q-item>
              <q-item
                v-if="canEdit"
                clickable
                data-test="archive"
                @click="emit('archive', link, !link.archived)"
              >
                <q-item-section avatar
                  ><q-icon :name="link.archived ? 'unarchive' : 'archive'"
                /></q-item-section>
                <q-item-section>{{ link.archived ? 'Unarchive' : 'Archive' }}</q-item-section>
              </q-item>
              <q-item
                v-if="canDelete"
                clickable
                class="text-negative"
                data-test="delete"
                @click="emit('delete', link)"
              >
                <q-item-section avatar><q-icon name="delete" /></q-item-section>
                <q-item-section>Delete</q-item-section>
              </q-item>
            </q-list>
          </q-menu>
        </q-btn>
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import type { Link } from '@/api/types';
import { copyText } from '@/shared/clipboard';
import { displayUrl, formatDate } from '@/shared/format';

import { isExpired } from '../form';

withDefaults(
  defineProps<{ link: Link; canEdit: boolean; canDelete: boolean; selected?: boolean }>(),
  { selected: false },
);
const emit = defineEmits<{
  edit: [Link];
  archive: [Link, boolean];
  delete: [Link];
  select: [Link, boolean];
  campaign: [Link];
}>();
</script>

<style scoped>
.link-title {
  text-decoration: none;
}
.link-title:hover {
  text-decoration: underline;
}
</style>
