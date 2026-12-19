<template>
  <Badge v-if="locked" variant="secondary" data-test="plan-badge">Paid plans</Badge>
</template>

<script setup lang="ts">
/** Marks a feature the workspace's plan doesn't have (which plan has what is the server's data). */
import { computed } from 'vue';

import { Badge } from '@/components/ui/badge';

import { useEntitlements } from '../queries';

const props = defineProps<{ capability: string }>();
const entitlements = useEntitlements();
const locked = computed(() => entitlements.data.value?.capabilities[props.capability] === false);
</script>
