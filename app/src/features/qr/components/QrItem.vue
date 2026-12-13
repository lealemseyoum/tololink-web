<template>
  <q-item class="q-py-md" data-test="qr-card">
    <q-item-section side top class="q-pr-md">
      <QrImage :qr="qr" :size="88" class="qr-thumb" />
    </q-item-section>
    <q-item-section>
      <q-item-label class="text-weight-medium ellipsis">{{
        qr.title || QR_TYPE_LABEL[qr.type]
      }}</q-item-label>
      <q-item-label class="ellipsis text-grey-8" :title="qr.encoded_text">
        {{ qr.dynamic ? displayUrl(qr.encoded_text) : qr.encoded_text }}
        <q-btn
          v-if="qr.dynamic"
          flat
          dense
          round
          size="sm"
          icon="content_copy"
          aria-label="Copy short link"
          @click="copyText(qr.encoded_text, 'Short link copied')"
        />
      </q-item-label>
      <q-item-label caption class="row items-center q-gutter-xs q-mt-xs">
        <q-chip dense size="sm" :icon="QR_TYPE_ICON[qr.type]" class="q-ma-none">{{
          QR_TYPE_LABEL[qr.type]
        }}</q-chip>
        <span v-if="qr.created_at" class="q-ml-sm">{{ formatDate(qr.created_at) }}</span>
        <q-badge v-if="qr.dynamic" color="primary" outline label="Dynamic" class="q-ml-sm" />
        <q-badge v-if="qr.has_logo" color="grey-7" outline label="Logo" />
        <q-badge v-if="qr.designation" color="grey-7" outline :label="qr.designation">
          <q-tooltip>Version and error-correction level</q-tooltip>
        </q-badge>
      </q-item-label>
    </q-item-section>

    <q-item-section side>
      <div class="row items-center no-wrap">
        <q-btn
          v-if="canEdit"
          flat
          round
          icon="edit"
          aria-label="Edit"
          data-test="edit"
          @click="emit('edit', qr)"
        >
          <q-tooltip>Edit</q-tooltip>
        </q-btn>
        <q-btn-dropdown
          flat
          no-caps
          color="primary"
          icon="download"
          :label="$q.screen.gt.xs ? 'Download' : undefined"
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
        <q-btn
          v-if="qr.link_id != null"
          flat
          round
          icon="insights"
          aria-label="Analytics"
          :to="{ name: 'link-details', params: { id: qr.link_id } }"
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
          icon="delete"
          aria-label="Delete"
          color="negative"
          data-test="delete"
          @click="emit('delete', qr)"
        >
          <q-tooltip>Delete</q-tooltip>
        </q-btn>
      </div>
    </q-item-section>
  </q-item>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';

import type { Qr } from '@/api/types';
import { copyText } from '@/shared/clipboard';
import { displayUrl, formatDate } from '@/shared/format';

import type { ImageFormat } from '../api';
import { QR_TYPE_ICON, QR_TYPE_LABEL } from '../content';
import QrImage from './QrImage.vue';

const $q = useQuasar();
defineProps<{ qr: Qr; canEdit: boolean }>();
const emit = defineEmits<{
  edit: [Qr];
  delete: [Qr];
  download: [Qr, ImageFormat];
  campaign: [Qr];
}>();
</script>

<style scoped>
.qr-thumb {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
}
</style>
