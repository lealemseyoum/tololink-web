<template>
  <div class="grid gap-3">
    <div v-for="(row, i) in model" :key="i" class="flex items-start gap-2" data-test="param-row">
      <Input
        v-model="row.name"
        :aria-label="`Parameter ${i + 1} name`"
        placeholder="ref"
        maxlength="64"
        autocapitalize="off"
        :aria-invalid="!!paramProblem(model, i)"
        data-test="param-name"
      />
      <Input
        v-model="row.value"
        :aria-label="`Parameter ${i + 1} value`"
        placeholder="Value, or empty"
        maxlength="255"
        data-test="param-value"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        class="mt-0.5"
        :aria-label="`Remove parameter ${i + 1}`"
        @click="model.splice(i, 1)"
      >
        <X />
      </Button>
    </div>
    <p v-if="problem" class="text-destructive text-sm" data-test="param-error">{{ problem }}</p>
    <Button
      v-if="model.length < MAX_PARAMS"
      type="button"
      variant="outline"
      size="sm"
      class="justify-self-start"
      data-test="param-add"
      @click="model.push({ name: '', value: '' })"
    >
      <Plus /> Add a parameter
    </Button>
    <p class="text-muted-foreground text-xs">
      For example <code>ref</code> = <code>partner-7</code>. Without a value nothing is added: the
      parameter is only counted in Analytics when someone opens the link with it and the link passes
      parameters on.
    </p>
  </div>
</template>

<script setup lang="ts">
import { Plus, X } from '@lucide/vue';
import { computed } from 'vue';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import { MAX_PARAMS, paramProblem, type ParamRow } from '../form';

const model = defineModel<ParamRow[]>({ required: true });
const problem = computed(
  () => model.value.map((_, i) => paramProblem(model.value, i)).find(Boolean) ?? '',
);
</script>
