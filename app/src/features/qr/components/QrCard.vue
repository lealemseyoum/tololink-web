<template>
  <q-card flat bordered class="column full-height" data-test="qr-card">
    <q-card-section class="flex flex-center q-pb-none">
      <QrImage :qr="qr" :size="160" />
    </q-card-section>
    <q-card-section class="col">
      <div class="text-weight-medium ellipsis">{{ qr.title || QR_TYPE_LABEL[qr.type] }}</div>
      <div class="text-caption text-grey-8 ellipsis-2-lines" :title="qr.encoded_text">
        {{ qr.encoded_text }}
      </div>
      <div class="row items-center q-gutter-xs q-mt-xs">
        <q-chip dense size="sm" :icon="QR_TYPE_ICON[qr.type]" class="q-ma-none">{{
          QR_TYPE_LABEL[qr.type]
        }}</q-chip>
        <q-badge v-if="qr.dynamic" color="primary" outline label="Dynamic" />
        <q-badge v-if="qr.has_logo" color="grey-7" outline label="Logo" />
        <q-badge v-if="qr.designation" color="grey-7" outline :label="qr.designation">
          <q-tooltip>Version and error-correction level</q-tooltip>
        </q-badge>
      </div>
    </q-card-section>
    <q-card-actions>
      <q-btn-dropdown
        flat
        no-caps
        color="primary"
        icon="download"
        label="Download"
        data-test="download"
        split
        @click="emit('download', qr, 'png')"
      >
        <q-list>
          <q-item v-close-popup clickable @click="emit('download', qr, 'png')">
            <q-item-section>PNG (1024 px)</q-item-section>
          </q-item>
          <q-item v-close-popup clickable @click="emit('download', qr, 'svg')">
            <q-item-section>SVG (vector, for print)</q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>
      <q-space />
      <q-btn
        v-if="qr.link_id != null"
        flat
        round
        icon="insights"
        aria-label="Analytics"
        :to="{ name: 'analytics', query: { link_id: qr.link_id } }"
      >
        <q-tooltip>Analytics</q-tooltip>
      </q-btn>
      <q-btn
        v-if="canEdit && qr.link_id != null"
        flat
        round
        icon="campaign"
        aria-label="Add to campaign"
        data-test="qr-add-to-campaign"
        @click="emit('campaign', qr)"
      >
        <q-tooltip>Add to campaign</q-tooltip>
      </q-btn>
      <q-btn
        v-if="canEdit"
        flat
        round
        icon="edit"
        aria-label="Edit"
        data-test="edit"
        @click="emit('edit', qr)"
      />
      <q-btn
        v-if="canEdit"
        flat
        round
        icon="delete"
        aria-label="Delete"
        color="negative"
        data-test="delete"
        @click="emit('delete', qr)"
      />
    </q-card-actions>
  </q-card>
</template>

<script setup lang="ts">
import type { Qr } from '@/api/types';

import type { ImageFormat } from '../api';
import { QR_TYPE_ICON, QR_TYPE_LABEL } from '../content';
import QrImage from './QrImage.vue';

defineProps<{ qr: Qr; canEdit: boolean }>();
const emit = defineEmits<{
  edit: [Qr];
  delete: [Qr];
  download: [Qr, ImageFormat];
  campaign: [Qr];
}>();
</script>
