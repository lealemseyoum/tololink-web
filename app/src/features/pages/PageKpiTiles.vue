<template>
  <div class="row q-col-gutter-md">
    <div v-for="t in pageTiles(report)" :key="t.key" class="col-6 col-md-3">
      <q-card flat bordered class="full-height" :data-test="`kpi-${t.key}`">
        <q-card-section>
          <div class="text-caption text-grey-8">{{ t.label }}</div>
          <q-skeleton v-if="!report" type="text" width="50%" class="text-h4" />
          <div v-else class="text-h4 text-weight-medium" data-test="kpi-value">
            {{ t.value }}
          </div>
          <div v-if="t.change" class="text-caption text-grey-8" data-test="kpi-change">
            <q-icon :name="t.up ? 'arrow_upward' : 'arrow_downward'" />
            {{ t.change }} vs previous {{ report?.period.days }} days
          </div>
        </q-card-section>
      </q-card>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PageReport } from '@/api/types';

import { pageTiles } from './analytics';

defineProps<{ report: PageReport | undefined }>();
</script>
