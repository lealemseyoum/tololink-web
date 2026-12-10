<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card style="width: 560px; max-width: 95vw" data-test="create-new-dialog">
      <q-card-section class="row items-center">
        <div class="text-h6">What do you want to create?</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>
      <q-card-section class="row q-col-gutter-md">
        <div v-for="choice in CREATE_CHOICES" :key="choice.kind" class="col-12 col-sm-6">
          <q-card
            v-close-popup
            flat
            bordered
            class="cursor-pointer create-choice"
            tabindex="0"
            role="button"
            :data-test="`create-${choice.kind}-choice`"
            @click="emit('choose', choice.kind)"
            @keydown.enter="emit('choose', choice.kind)"
          >
            <q-card-section class="row items-center no-wrap">
              <q-icon :name="choice.icon" size="sm" color="primary" class="q-mr-sm" />
              <div class="col">{{ choice.label }}</div>
              <kbd class="text-caption text-grey-7">{{ choice.key.toUpperCase() }}</kbd>
            </q-card-section>
          </q-card>
        </div>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { CREATE_CHOICES, type CreateKind } from './createNew';

defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; choose: [CreateKind] }>();
</script>

<style scoped>
.create-choice:hover,
.create-choice:focus-visible {
  border-color: var(--q-primary);
}
kbd {
  border: 1px solid currentColor;
  border-radius: 4px;
  padding: 0 6px;
}
</style>
