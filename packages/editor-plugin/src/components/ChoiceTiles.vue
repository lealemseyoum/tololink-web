<script setup lang="ts" generic="T extends string">
/** A row of picture tiles for one setting (radio group): the choice is seen, not read. */
defineProps<{ label: string; options: { value: T; label: string }[] }>();
const model = defineModel<T>({ required: true });
</script>

<template>
  <div class="tiles-field">
    <div class="tiles-field__label">{{ label }}</div>
    <div class="tiles" role="radiogroup" :aria-label="label">
      <button
        v-for="o in options"
        :key="o.value"
        type="button"
        role="radio"
        class="tile ed-focus"
        :class="{ 'tile--active': model === o.value }"
        :aria-checked="model === o.value"
        @click="model = o.value"
      >
        <span class="tile__visual"><slot :option="o" /></span>
        <span class="tile__label">{{ o.label }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.tiles-field { margin-top: 16px; }
.tiles-field__label { font-weight: 600; font-size: 0.9rem; margin-bottom: 8px; }
.tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(96px, 1fr)); gap: 8px; }
.tile { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 6px 8px; border: 1px solid var(--ed-border); border-radius: 10px; background: var(--ed-card); font: inherit; color: inherit; cursor: pointer; }
.tile:hover { border-color: #9aa9e6; }
.tile--active { border-color: var(--ed-primary); box-shadow: 0 0 0 1px var(--ed-primary); background: var(--ed-primary-soft); }
.tile__visual { display: flex; align-items: center; justify-content: center; min-height: 40px; width: 100%; }
.tile__label { font-size: 0.78rem; color: var(--ed-muted); }
</style>
