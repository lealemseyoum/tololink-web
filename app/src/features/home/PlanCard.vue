<template>
  <Card class="h-full gap-0 py-0 shadow-none" data-test="usage-card">
    <div class="flex items-start justify-between gap-2 p-4">
      <div>
        <div class="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          Your plan
        </div>
        <Skeleton v-if="isLoading" class="mt-1 h-6 w-20" />
        <div v-else class="text-xl font-bold" data-test="plan-name">{{ planName }}</div>
        <div v-if="until" class="text-muted-foreground mt-0.5 text-xs" data-test="plan-until">
          Runs until {{ until }}
        </div>
      </div>
      <Button
        v-if="canPay && (isFree || until)"
        as-child
        :variant="isFree ? 'default' : 'outline'"
        size="sm"
        data-test="home-upgrade"
      >
        <router-link :to="{ name: 'settings-plan' }">
          <Sparkles v-if="isFree" class="size-4" />{{ isFree ? 'Upgrade' : 'Renew' }}
        </router-link>
      </Button>
      <Button v-else-if="!isFree" as-child variant="ghost" size="sm" class="text-primary">
        <router-link :to="{ name: 'settings-plan' }">View plans</router-link>
      </Button>
    </div>

    <div
      v-if="nudge"
      class="bg-primary/5 border-border mx-4 mb-4 grid gap-1 rounded-lg border p-3 text-sm"
      data-test="plan-nudge"
    >
      <span>{{ nudge }}</span>
      <router-link
        v-if="canPay"
        :to="{ name: 'settings-plan' }"
        class="text-primary inline-flex items-center gap-1 font-semibold"
      >
        See plans<ArrowRight class="size-4" />
      </router-link>
      <span v-else class="text-muted-foreground" data-test="plan-ask-admin">
        Ask an owner or admin to upgrade.
      </span>
    </div>
    <p
      v-else-if="isFree && !isLoading && !canPay"
      class="text-muted-foreground px-4 pb-4 text-xs"
      data-test="plan-ask-admin"
    >
      Want more? Ask an owner or admin to upgrade this workspace.
    </p>

    <ul class="divide-y border-t">
      <li
        v-for="row in rows"
        :key="row.key"
        class="flex items-start gap-2 p-4"
        :data-test="`usage-${row.key}`"
      >
        <div class="min-w-0 flex-1">
          <div>
            {{ row.label }}
            <span v-if="row.hint" class="text-muted-foreground text-xs">{{ row.hint }}</span>
          </div>
          <Progress
            v-if="row.progress != null"
            :model-value="row.progress * 100"
            class="bg-muted mt-1 h-1.5"
            :class="
              row.progress >= 1
                ? '[&>[data-slot=progress-indicator]]:bg-destructive'
                : row.progress >= 0.8
                  ? '[&>[data-slot=progress-indicator]]:bg-warning'
                  : ''
            "
            :aria-label="`${row.label}: ${row.value}`"
          />
        </div>
        <div class="font-medium">{{ row.value }}</div>
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { ArrowRight, Sparkles } from '@lucide/vue';
import { computed } from 'vue';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { formatDate } from '@/features/billing/format';
import { useEntitlements, usePlans, useUsage } from '@/features/billing/queries';
import { offerFor } from '@/features/billing/upgrade';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import { nudgeFor, usageRows } from './home';

const { data, isLoading } = useEntitlements();
const plans = usePlans();
const usage = useUsage();
const { can } = useCurrentWorkspace();

const rows = computed(() => usageRows(data.value, usage.data.value));
const canPay = computed(() => can('admin'));
const planName = computed(() => {
  const code = data.value?.plan;
  if (!code) return 'No plan';
  return plans.data.value?.find((p) => p.code === code)?.name ?? code;
});
const until = computed(() => formatDate(data.value?.plan_until));
/** On a plan nobody pays for: no end date and no birr price. */
const isFree = computed(() => {
  const plan = plans.data.value?.find((p) => p.code === data.value?.plan);
  const paid = plan?.prices.some((p) => p.currency === 'ETB' && p.amount_minor > 0);
  return !!data.value && !paid;
});
const nudge = computed(() => {
  if (!isFree.value) return null;
  return nudgeFor(rows.value, (key) => offerFor(plans.data.value, data.value, key)?.text ?? null);
});
</script>
