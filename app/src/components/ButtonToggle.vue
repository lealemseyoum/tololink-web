<script setup lang="ts" generic="T extends string">
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

/** A single-choice segmented control (a `ToggleGroup` that cannot be emptied). `data-test` goes on the group. */
const props = defineProps<{ options: { label: string; value: T }[]; size?: 'sm' | 'default' }>();
const model = defineModel<T>({ required: true });

function onUpdate(v: unknown) {
  const hit = props.options.find((o) => o.value === v); // a chosen option cannot be unchosen
  if (hit) model.value = hit.value;
}
</script>

<template>
  <ToggleGroup
    type="single"
    variant="outline"
    :size="size ?? 'sm'"
    :model-value="model"
    @update:model-value="onUpdate"
  >
    <ToggleGroupItem v-for="o in options" :key="o.value" :value="o.value">{{
      o.label
    }}</ToggleGroupItem>
  </ToggleGroup>
</template>
