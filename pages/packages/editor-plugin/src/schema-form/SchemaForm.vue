<script setup lang="ts">
import { newId } from "@tololink-pages/core";
import AssetField from "./AssetField.vue";
import { isShown, optionLabel, type Field } from "./fields";

export type Uploader = (file: File) => Promise<{ asset_id: string; url: string }>;

const props = defineProps<{
  fields: Field[];
  modelValue: Record<string, unknown>;
  assets: Record<string, string>;
  upload: Uploader | null;
  /** Error messages keyed by field key (first path segment below this form). */
  errors?: Record<string, string>;
}>();
const emit = defineEmits<{ "update:modelValue": [value: Record<string, unknown>] }>();

function set(key: string, value: unknown): void {
  const next = { ...props.modelValue };
  if (value === "" || value === undefined) delete next[key];
  else next[key] = value;
  emit("update:modelValue", next);
}

function items(key: string): Record<string, unknown>[] {
  return (props.modelValue[key] as Record<string, unknown>[] | undefined) ?? [];
}

function setItem(key: string, index: number, value: Record<string, unknown>): void {
  const list = [...items(key)];
  list[index] = value;
  set(key, list);
}

function addItem(field: Extract<Field, { kind: "items" }>): void {
  const item: Record<string, unknown> = { id: newId("i") };
  for (const f of field.item) {
    if (f.kind === "toggle") item[f.key] = true;
    else if (f.kind === "select") item[f.key] = f.options[0];
    else if (f.kind === "text" && f.required) item[f.key] = f.inputType === "url" ? "https://" : "";
  }
  set(field.key, [...items(field.key), item]);
}

function removeItem(key: string, index: number): void {
  set(key, items(key).filter((_, i) => i !== index));
}

function moveItem(key: string, index: number, delta: number): void {
  const list = [...items(key)];
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target]!, list[index]!];
  set(key, list);
}
</script>

<template>
  <div class="schema-form column q-gutter-sm">
    <!-- Fields with x-show-when appear only while they apply (e.g. a bot's start parameter). -->
    <template v-for="field in fields.filter((f) => isShown(f, modelValue))" :key="field.key">
      <q-input
        v-if="field.kind === 'text'"
        :model-value="(modelValue[field.key] as string | undefined) ?? ''"
        :label="field.label + (field.required ? '' : ' (optional)')"
        :hint="field.hint"
        :type="field.multiline ? 'textarea' : field.inputType"
        :autogrow="field.multiline"
        :maxlength="field.maxLength"
        :error="Boolean(errors?.[field.key])"
        :error-message="errors?.[field.key]"
        dense
        outlined
        @update:model-value="(v) => set(field.key, v === null ? '' : String(v))"
      />
      <q-input
        v-else-if="field.kind === 'colour'"
        :model-value="(modelValue[field.key] as string | undefined) ?? ''"
        :label="field.label"
        maxlength="7"
        dense
        outlined
        @update:model-value="(v) => set(field.key, String(v ?? '').toUpperCase())"
      >
        <template #append>
          <input
            type="color"
            class="schema-form__swatch"
            :aria-label="field.label"
            :value="(modelValue[field.key] as string | undefined) ?? '#000000'"
            @input="(e) => set(field.key, (e.target as HTMLInputElement).value.toUpperCase())"
          />
        </template>
      </q-input>
      <q-select
        v-else-if="field.kind === 'select'"
        :model-value="modelValue[field.key] ?? field.options[0]"
        :options="field.options.map((o) => ({ label: optionLabel(field.key, o), value: o }))"
        emit-value
        map-options
        :label="field.label"
        :hint="field.hint"
        dense
        outlined
        @update:model-value="(v) => set(field.key, v)"
      />
      <q-toggle
        v-else-if="field.kind === 'toggle'"
        :model-value="Boolean(modelValue[field.key])"
        :label="field.label"
        @update:model-value="(v) => set(field.key, v)"
      />
      <AssetField
        v-else-if="field.kind === 'asset'"
        :label="field.label"
        :asset-id="(modelValue[field.key] as string | null | undefined) ?? null"
        :assets="assets"
        :upload="upload"
        @update:asset-id="(v) => set(field.key, v ?? undefined)"
      />
      <div v-else-if="field.kind === 'items'" class="schema-form__items">
        <div class="text-subtitle2 q-mb-xs">{{ field.label }}</div>
        <q-card v-for="(item, index) in items(field.key)" :key="String(item['id'] ?? index)" flat bordered class="q-pa-sm q-mb-sm">
          <SchemaForm
            :fields="field.item"
            :model-value="item"
            :assets="assets"
            :upload="upload"
            @update:model-value="(v) => setItem(field.key, index, v)"
          />
          <div class="row justify-end q-gutter-xs q-mt-xs">
            <q-btn flat dense round icon="arrow_upward" aria-label="Move up" :disable="index === 0" @click="moveItem(field.key, index, -1)" />
            <q-btn flat dense round icon="arrow_downward" aria-label="Move down" :disable="index === items(field.key).length - 1" @click="moveItem(field.key, index, 1)" />
            <q-btn flat dense round icon="delete" aria-label="Remove" @click="removeItem(field.key, index)" />
          </div>
        </q-card>
        <q-btn
          outline
          dense
          icon="add"
          label="Add item"
          :disable="field.maxItems !== undefined && items(field.key).length >= field.maxItems"
          @click="addItem(field)"
        />
      </div>
    </template>
  </div>
</template>

<style scoped>
.schema-form__swatch { width: 28px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; }
</style>
