<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

defineOptions({ inheritAttrs: false });

/** An icon-only button (or link, with `to`) with a tooltip; `label` is also its accessible name. */
withDefaults(
  defineProps<{
    label: string;
    to?: RouteLocationRaw;
    variant?: 'ghost' | 'outline' | 'secondary' | 'default' | 'destructive';
    size?: 'icon' | 'icon-sm' | 'icon-xs' | 'icon-lg';
    tooltip?: boolean;
  }>(),
  { variant: 'ghost', size: 'icon', tooltip: true },
);
</script>

<template>
  <Tooltip v-if="tooltip">
    <TooltipTrigger as-child>
      <Button v-if="to" v-bind="$attrs" as-child :variant="variant" :size="size">
        <RouterLink :to="to" :aria-label="label"><slot /></RouterLink>
      </Button>
      <Button
        v-else
        v-bind="$attrs"
        type="button"
        :variant="variant"
        :size="size"
        :aria-label="label"
      >
        <slot />
      </Button>
    </TooltipTrigger>
    <TooltipContent>{{ label }}</TooltipContent>
  </Tooltip>
  <template v-else>
    <Button v-if="to" v-bind="$attrs" as-child :variant="variant" :size="size">
      <RouterLink :to="to" :aria-label="label"><slot /></RouterLink>
    </Button>
    <Button
      v-else
      v-bind="$attrs"
      type="button"
      :variant="variant"
      :size="size"
      :aria-label="label"
    >
      <slot />
    </Button>
  </template>
</template>
