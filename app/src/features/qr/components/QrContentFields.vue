<template>
  <div class="grid gap-3">
    <template v-for="f in fields" :key="f.key">
      <label v-if="f.kind === 'toggle'" class="flex items-center gap-2 text-sm">
        <Switch
          :model-value="model[f.key] === true"
          @update:model-value="model[f.key] = $event"
        />
        {{ f.label }}
      </label>
      <FormField
        v-else-if="f.kind === 'select'"
        v-slot="{ id }"
        :label="f.label"
      >
        <Select
          :model-value="String(model[f.key] ?? '')"
          @update:model-value="model[f.key] = String($event)"
        >
          <SelectTrigger :id="id" class="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem v-for="o in f.options" :key="o.value" :value="o.value">{{
              o.label
            }}</SelectItem>
          </SelectContent>
        </Select>
      </FormField>
      <FormField
        v-else
        v-slot="{ id, invalid }"
        :label="f.required ? f.label : `${f.label} (optional)`"
        :error="errors[f.key]"
      >
        <Textarea
          v-if="f.kind === 'textarea'"
          :id="id"
          :model-value="String(model[f.key] ?? '')"
          :aria-invalid="invalid"
          :data-test="`content-${f.key}`"
          @update:model-value="model[f.key] = String($event)"
        />
        <Input
          v-else
          :id="id"
          :model-value="String(model[f.key] ?? '')"
          :type="f.kind ?? 'text'"
          :aria-invalid="invalid"
          :data-test="`content-${f.key}`"
          @update:model-value="model[f.key] = String($event)"
        />
      </FormField>
    </template>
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useValidation } from '@/composables/useValidation';
import { computed } from 'vue';

import type { QrType } from '@/api/types';

import { CONTENT_FIELDS } from '../content';

const props = defineProps<{ type: Exclude<QrType, 'url'> }>();
const model = defineModel<Record<string, string | boolean>>({ required: true });
const fields = computed(() => CONTENT_FIELDS[props.type]);
const { errors, validate: check } = useValidation();

/** Checks the required fields; shows a message under each empty one. */
function validate(): boolean {
  return check(
    Object.fromEntries(
      fields.value
        .filter((f) => f.required)
        .map((f) => [
          f.key,
          !String(model.value[f.key] ?? '').trim() && `Enter the ${f.label.toLowerCase()}`,
        ]),
    ),
  );
}
defineExpose({ validate });
</script>
