<template>
  <div
    class="flex items-start gap-2 px-4 py-4"
    :class="{ 'bg-accent/60': selected }"
    data-test="link-item"
  >
    <Checkbox
      class="mt-1"
      :model-value="selected"
      :aria-label="`Select ${link.title || displayUrl(link.short_url)}`"
      data-test="select-link"
      @update:model-value="emit('select', link, $event === true)"
    />
    <div class="min-w-0 flex-1">
      <div class="truncate font-medium">
        <router-link
          :to="{ name: 'link-details', params: { id: link.id } }"
          class="hover:underline"
          data-test="link-details"
          >{{ link.title || displayUrl(link.destination) }}</router-link
        >
      </div>
      <div class="flex items-center gap-1">
        <a
          :href="link.short_url"
          target="_blank"
          rel="noopener"
          class="text-primary font-medium"
          data-test="short-url"
        >
          {{ displayUrl(link.short_url) }}
        </a>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label="Copy short link"
          @click="copyText(link.short_url, 'Short link copied')"
        >
          <Copy />
        </Button>
      </div>
      <div class="text-muted-foreground truncate text-xs">{{ link.destination }}</div>
      <div class="text-muted-foreground mt-1 flex flex-wrap items-center gap-1 text-xs">
        <span>{{ formatDate(link.created_at) }}</span>
        <Badge v-if="link.blocked" variant="destructive">Blocked</Badge>
        <Badge v-else-if="link.archived" variant="secondary">Archived</Badge>
        <Badge v-else-if="isExpired(link)" class="bg-warning text-black">Expired</Badge>
        <Badge v-else-if="link.expires_at" variant="outline"
          >Expires {{ formatDate(link.expires_at) }}</Badge
        >
        <Badge v-for="t in link.tags" :key="t" variant="secondary" class="gap-1">
          <Tag class="size-3" />{{ t }}
        </Badge>
      </div>
    </div>

    <div class="flex items-center">
      <IconButton v-if="canEdit" label="Edit" @click="emit('edit', link)"><Pencil /></IconButton>
      <IconButton label="QR code" :to="{ name: 'qr-codes', query: { link_id: link.id } }">
        <QrCode />
      </IconButton>
      <IconButton label="Analytics" :to="{ name: 'link-details', params: { id: link.id } }">
        <BarChart3 />
      </IconButton>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="ghost" size="icon" aria-label="More actions" data-test="link-actions">
            <MoreVertical />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="min-w-50">
          <DropdownMenuItem v-if="canEdit" data-test="edit" @select="emit('edit', link)">
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem
            v-if="canEdit"
            data-test="add-to-campaign"
            @select="emit('campaign', link)"
          >
            <Megaphone /> Add to campaign
          </DropdownMenuItem>
          <DropdownMenuItem as-child>
            <router-link :to="{ name: 'qr-codes', query: { link_id: link.id } }">
              <QrCode /> QR code
            </router-link>
          </DropdownMenuItem>
          <DropdownMenuItem @select="copyText(link.long_url, 'Long URL copied')">
            <LinkIcon /> Copy long URL
          </DropdownMenuItem>
          <DropdownMenuItem
            v-if="canEdit"
            data-test="archive"
            @select="emit('archive', link, !link.archived)"
          >
            <ArchiveRestore v-if="link.archived" /><Archive v-else />
            {{ link.archived ? 'Unarchive' : 'Archive' }}
          </DropdownMenuItem>
          <DropdownMenuItem
            v-if="canDelete"
            variant="destructive"
            data-test="delete"
            @select="emit('delete', link)"
          >
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </div>
</template>

<script setup lang="ts">
import {
  Archive,
  ArchiveRestore,
  BarChart3,
  Copy,
  Link as LinkIcon,
  Megaphone,
  MoreVertical,
  Pencil,
  QrCode,
  Tag,
  Trash2,
} from '@lucide/vue';

import IconButton from '@/components/IconButton.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
