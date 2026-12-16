<template>
  <FormField :label="label">
    <div class="flex items-center gap-1">
      <SearchableSelect
        v-bind="$attrs"
        :model-value="modelValue"
        :options="options"
        :disabled="readonly"
        placeholder="Select a time zone"
        search-placeholder="Search time zones"
        @update:model-value="(v) => emit('update:modelValue', (v as string | null) ?? null)"
      />
      <Button
        v-if="clearable && modelValue && !readonly"
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Clear time zone"
        @click="emit('update:modelValue', null)"
      >
        <X />
      </Button>
    </div>
  </FormField>
</template>

<script setup lang="ts">
import { X } from '@lucide/vue';

import SearchableSelect, { type SearchableSelectOption } from '@/components/SearchableSelect.vue';
import FormField from '@/components/FormField.vue';
import { Button } from '@/components/ui/button';
import { timeZoneOptions } from '@/shared/timeZones';

defineOptions({ inheritAttrs: false });
defineProps<{
  modelValue: string | null;
  label: string;
  clearable?: boolean;
  readonly?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>();

const options: SearchableSelectOption<string>[] = timeZoneOptions().map((z) => ({
  value: z,
  label: z,
}));
</script>
