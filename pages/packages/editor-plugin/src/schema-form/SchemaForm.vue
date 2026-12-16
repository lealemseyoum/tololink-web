<script setup lang="ts">
import { newId } from "@tololink-pages/core";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "@lucide/vue";
import FieldBox from "../components/FieldBox.vue";
import SelectField from "../components/SelectField.vue";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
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
  <div class="schema-form grid gap-3">
    <!-- Fields with x-show-when appear only while they apply (e.g. a bot's start parameter). -->
    <template v-for="field in fields.filter((f) => isShown(f, modelValue))" :key="field.key">
      <FieldBox
        v-if="field.kind === 'text'"
        :label="field.label + (field.required ? '' : ' (optional)')"
        :hint="field.hint"
        :error="errors?.[field.key]"
      >
        <template #default="{ id, invalid }">
          <Textarea
            v-if="field.multiline"
            :id="id"
            :model-value="(modelValue[field.key] as string | undefined) ?? ''"
            :maxlength="field.maxLength"
            :aria-invalid="invalid"
            class="field-sizing-content min-h-16"
            @update:model-value="(v) => set(field.key, String(v ?? ''))"
          />
          <Input
            v-else
            :id="id"
            :model-value="(modelValue[field.key] as string | undefined) ?? ''"
            :type="field.inputType"
            :maxlength="field.maxLength"
            :aria-invalid="invalid"
            @update:model-value="(v) => set(field.key, String(v ?? ''))"
          />
        </template>
      </FieldBox>
      <FieldBox v-else-if="field.kind === 'colour'" :label="field.label">
        <template #default="{ id }">
          <div class="flex items-center gap-2">
            <Input
              :id="id"
              :model-value="(modelValue[field.key] as string | undefined) ?? ''"
              maxlength="7"
              @update:model-value="(v) => set(field.key, String(v ?? '').toUpperCase())"
            />
            <input
              type="color"
              class="schema-form__swatch"
              :aria-label="field.label"
              :value="(modelValue[field.key] as string | undefined) ?? '#000000'"
              @input="(e) => set(field.key, (e.target as HTMLInputElement).value.toUpperCase())"
            />
          </div>
        </template>
      </FieldBox>
      <SelectField
        v-else-if="field.kind === 'select'"
        :model-value="String(modelValue[field.key] ?? field.options[0])"
        :options="field.options.map((o) => ({ label: optionLabel(field.key, o), value: String(o) }))"
        :label="field.label"
        :hint="field.hint"
        @update:model-value="(v) => set(field.key, field.options.find((o) => String(o) === v) ?? v)"
      />
      <label v-else-if="field.kind === 'toggle'" class="flex items-center gap-2 text-sm">
        <Switch :model-value="Boolean(modelValue[field.key])" @update:model-value="(v) => set(field.key, v)" />
        {{ field.label }}
      </label>
      <AssetField
        v-else-if="field.kind === 'asset'"
        :label="field.label"
        :asset-id="(modelValue[field.key] as string | null | undefined) ?? null"
        :assets="assets"
        :upload="upload"
        @update:asset-id="(v) => set(field.key, v ?? undefined)"
      />
      <div v-else-if="field.kind === 'items'" class="schema-form__items">
        <div class="mb-1 text-sm font-medium">{{ field.label }}</div>
        <div v-for="(item, index) in items(field.key)" :key="String(item['id'] ?? index)" class="mb-2 rounded-md border p-2">
          <SchemaForm
            :fields="field.item"
            :model-value="item"
            :assets="assets"
            :upload="upload"
            @update:model-value="(v) => setItem(field.key, index, v)"
          />
          <div class="mt-1 flex justify-end gap-1">
            <Button variant="ghost" size="icon-sm" aria-label="Move up" :disabled="index === 0" @click="moveItem(field.key, index, -1)"><ArrowUp /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Move down" :disabled="index === items(field.key).length - 1" @click="moveItem(field.key, index, 1)"><ArrowDown /></Button>
            <Button variant="ghost" size="icon-sm" aria-label="Remove" @click="removeItem(field.key, index)"><Trash2 /></Button>
          </div>
        </div>
        <Button variant="outline" size="sm" :disabled="field.maxItems !== undefined && items(field.key).length >= field.maxItems" @click="addItem(field)"><Plus />Add item</Button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.schema-form__swatch { width: 28px; height: 28px; padding: 0; border: 0; background: none; cursor: pointer; }
</style>
