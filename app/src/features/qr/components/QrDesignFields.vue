<template>
  <div class="grid items-start gap-3 sm:grid-cols-12">
    <FormField #default="{ id }" label="Code colour" class="sm:col-span-4">
      <div class="flex items-center gap-1">
        <Input :id="id" v-model="model.dark" maxlength="7" data-test="dark" />
        <input
          v-model="model.dark"
          type="color"
          class="size-8 shrink-0 cursor-pointer border-0 bg-transparent p-0"
          aria-label="Pick the code colour"
        />
      </div>
    </FormField>
    <FormField #default="{ id }" label="Background" class="sm:col-span-4">
      <div class="flex items-center gap-1">
        <Input :id="id" v-model="model.light" maxlength="7" data-test="light" />
        <input
          v-model="model.light"
          type="color"
          class="size-8 shrink-0 cursor-pointer border-0 bg-transparent p-0"
          aria-label="Pick the background colour"
        />
      </div>
    </FormField>
    <FormField
      #default="{ id }"
      label="Error correction"
      :hint="hasLogo ? 'A logo always uses H' : 'Higher survives more damage'"
      class="sm:col-span-4"
    >
      <Select v-model="model.errorCorrection">
        <SelectTrigger :id="id" class="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem v-for="o in ERROR_CORRECTION" :key="o.value" :value="o.value">{{
            o.label
          }}</SelectItem>
        </SelectContent>
      </Select>
    </FormField>
    <div
      v-if="lowContrast"
      class="text-destructive text-xs sm:col-span-12"
      data-test="contrast-warning"
    >
      The colours need more contrast (at least {{ MIN_CONTRAST }}:1, now {{ ratioText }}:1) and dark
      modules on a light background, or phones may not scan the code.
    </div>
  </div>
</template>

<script setup lang="ts">
import FormField from '@/components/FormField.vue';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { computed } from 'vue';

import { contrastRatio, ERROR_CORRECTION, MIN_CONTRAST, type QrDesign } from '../content';

const model = defineModel<QrDesign>({ required: true });
defineProps<{ hasLogo?: boolean }>();

const ratio = computed(() => contrastRatio(model.value.dark, model.value.light));
const ratioText = computed(() => (Number.isNaN(ratio.value) ? '?' : ratio.value.toFixed(1)));
const lowContrast = computed(() => Number.isNaN(ratio.value) || ratio.value < MIN_CONTRAST);
</script>
