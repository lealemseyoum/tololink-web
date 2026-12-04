<template>
  <div class="row q-col-gutter-sm items-start">
    <div class="col-6 col-sm-4">
      <q-input
        v-model="model.dark"
        label="Code colour"
        outlined
        dense
        maxlength="7"
        data-test="dark"
      >
        <template #append>
          <input
            v-model="model.dark"
            type="color"
            class="colour-swatch"
            aria-label="Pick the code colour"
          />
        </template>
      </q-input>
    </div>
    <div class="col-6 col-sm-4">
      <q-input
        v-model="model.light"
        label="Background"
        outlined
        dense
        maxlength="7"
        data-test="light"
      >
        <template #append>
          <input
            v-model="model.light"
            type="color"
            class="colour-swatch"
            aria-label="Pick the background colour"
          />
        </template>
      </q-input>
    </div>
    <div class="col-12 col-sm-4">
      <q-select
        v-model="model.errorCorrection"
        :options="ERROR_CORRECTION"
        emit-value
        map-options
        outlined
        dense
        label="Error correction"
        :hint="hasLogo ? 'A logo always uses H' : 'Higher survives more damage'"
      />
    </div>
    <div v-if="lowContrast" class="col-12 text-caption text-negative" data-test="contrast-warning">
      The colours need more contrast (at least {{ MIN_CONTRAST }}:1, now {{ ratioText }}:1) and dark
      modules on a light background, or phones may not scan the code.
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { contrastRatio, ERROR_CORRECTION, MIN_CONTRAST, type QrDesign } from '../content';

const model = defineModel<QrDesign>({ required: true });
defineProps<{ hasLogo?: boolean }>();

const ratio = computed(() => contrastRatio(model.value.dark, model.value.light));
const ratioText = computed(() => (Number.isNaN(ratio.value) ? '?' : ratio.value.toFixed(1)));
const lowContrast = computed(() => Number.isNaN(ratio.value) || ratio.value < MIN_CONTRAST);
</script>

<style scoped>
.colour-swatch {
  width: 28px;
  height: 28px;
  border: none;
  padding: 0;
  background: none;
  cursor: pointer;
}
</style>
