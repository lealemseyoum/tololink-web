<script setup lang="ts">
import FieldBox from "./FieldBox.vue";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";

/** A labelled dropdown over `{ label, value }` options. */
defineProps<{ label: string; options: { label: string; value: string }[]; hint?: string }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <FieldBox :label="label" :hint="hint">
    <template #default="{ id }">
      <Select :model-value="model" @update:model-value="(v) => (model = String(v))">
        <SelectTrigger :id="id" class="w-full"><SelectValue /></SelectTrigger>
        <SelectContent class="tlp-root">
          <SelectItem v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</SelectItem>
        </SelectContent>
      </Select>
    </template>
  </FieldBox>
</template>
