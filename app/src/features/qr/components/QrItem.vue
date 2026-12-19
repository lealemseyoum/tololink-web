<template>
  <div class="flex items-start gap-4 px-4 py-4" data-test="qr-card">
    <QrImage :qr="qr" :size="88" class="rounded-lg border" />
    <div class="min-w-0 flex-1">
      <div class="truncate font-medium">{{ qr.title || QR_TYPE_LABEL[qr.type] }}</div>
      <div class="text-muted-foreground flex items-center gap-1 truncate" :title="qr.encoded_text">
        <span class="truncate">{{
          qr.dynamic ? displayUrl(qr.encoded_text) : qr.encoded_text
        }}</span>
        <Button
          v-if="qr.dynamic"
          variant="ghost"
          size="icon-xs"
          aria-label="Copy short link"
          @click="copyText(qr.encoded_text, 'Short link copied')"
        >
          <Copy />
        </Button>
      </div>
      <div class="text-muted-foreground mt-1 flex flex-wrap items-center gap-1 text-xs">
        <Badge variant="secondary" class="gap-1">
          <component :is="QR_TYPE_ICONS[qr.type]" class="size-3" />{{ QR_TYPE_LABEL[qr.type] }}
        </Badge>
        <span v-if="qr.created_at" class="ml-1">{{ formatDate(qr.created_at) }}</span>
        <Badge v-if="qr.dynamic" variant="outline" class="border-primary text-primary"
          >Dynamic</Badge
        >
        <Tooltip v-if="print">
          <TooltipTrigger as-child>
            <Badge variant="outline" data-test="print-size"
              >Print {{ print.min }} mm or wider</Badge
            >
          </TooltipTrigger>
          <TooltipContent
            >Width with the white border. GS1 recommends {{ print.target }} mm for this
            code.</TooltipContent
          >
        </Tooltip>
        <Badge v-if="qr.has_logo" variant="outline">Logo</Badge>
        <Tooltip v-if="qr.designation">
          <TooltipTrigger as-child>
            <Badge variant="outline">{{ qr.designation }}</Badge>
          </TooltipTrigger>
          <TooltipContent>Version and error-correction level</TooltipContent>
        </Tooltip>
      </div>
    </div>

    <div class="flex items-center">
      <IconButton v-if="canEdit" label="Edit" data-test="edit" @click="emit('edit', qr)">
        <Pencil />
      </IconButton>
      <div class="inline-flex" data-test="download">
        <Button
          variant="ghost"
          class="text-primary rounded-r-none"
          @click="emit('download', qr, 'png')"
        >
          <Download /> <span class="max-sm:sr-only">Download</span>
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger as-child>
            <Button
              variant="ghost"
              size="icon"
              class="text-primary rounded-l-none"
              aria-label="More download formats"
            >
              <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem @select="emit('download', qr, 'png')">PNG (1024 px)</DropdownMenuItem>
            <DropdownMenuItem @select="emit('download', qr, 'svg')">
              SVG (vector, for print)
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <IconButton
        v-if="qr.link_id != null"
        label="Analytics"
        :to="{ name: 'link-details', params: { id: qr.link_id } }"
      >
        <BarChart3 />
      </IconButton>
      <IconButton
        v-if="canEdit && qr.link_id != null"
        label="Add to campaign"
        data-test="qr-add-to-campaign"
        @click="emit('campaign', qr)"
      >
        <Megaphone />
      </IconButton>
      <IconButton
        v-if="canEdit"
        label="Delete"
        class="text-destructive"
        data-test="delete"
        @click="emit('delete', qr)"
      >
        <Trash2 />
      </IconButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { BarChart3, ChevronDown, Copy, Download, Megaphone, Pencil, Trash2 } from '@lucide/vue';

import { computed } from 'vue';

import IconButton from '@/components/IconButton.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

import type { Qr } from '@/api/types';
import { copyText } from '@/shared/clipboard';
import { displayUrl, formatDate } from '@/shared/format';

import type { ImageFormat } from '../api';
import { QR_TYPE_LABEL } from '../content';
import { printSize } from '../gs1';
import { QR_TYPE_ICONS } from './icons';
import QrImage from './QrImage.vue';

const props = defineProps<{ qr: Qr; canEdit: boolean }>();
const print = computed(() =>
  props.qr.type === 'gs1_digital_link' ? printSize(props.qr.designation) : null,
);
const emit = defineEmits<{
  edit: [Qr];
  delete: [Qr];
  download: [Qr, ImageFormat];
  campaign: [Qr];
}>();
</script>
