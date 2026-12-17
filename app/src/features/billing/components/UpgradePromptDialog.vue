<template>
  <Dialog :open="limitPrompt.open" @update:open="(v) => !v && closeLimitPrompt()">
    <DialogContent class="max-w-md" data-test="upgrade-prompt">
      <DialogHeader>
        <div
          class="bg-primary/10 text-primary mb-1 grid size-11 place-items-center rounded-xl"
          aria-hidden="true"
        >
          <Sparkles class="size-5" />
        </div>
        <DialogTitle data-test="upgrade-title">{{ promptTitle(limitPrompt.key) }}</DialogTitle>
        <DialogDescription data-test="upgrade-message">{{ limitPrompt.message }}</DialogDescription>
      </DialogHeader>

      <div
        v-if="offer"
        class="bg-primary/5 border-border grid gap-1 rounded-xl border p-4"
        data-test="upgrade-offer"
      >
        <div class="font-bold">{{ offer.plan.name }}</div>
        <div v-if="offer.text" class="text-sm">{{ offer.text }}</div>
        <div v-else class="text-sm">Included in {{ offer.plan.name }}.</div>
        <div v-if="offer.monthly" class="text-muted-foreground text-sm">
          From {{ formatPrice(offer.monthly) }} a month, paid in birr on Chapa.
        </div>
      </div>

      <p v-if="!canPay" class="text-muted-foreground text-sm" data-test="upgrade-ask-admin">
        Only an owner or admin can change the plan. Ask one of them to upgrade this workspace.
      </p>

      <DialogFooter>
        <Button variant="ghost" data-test="upgrade-dismiss" @click="closeLimitPrompt">
          {{ canPay ? 'Not now' : 'OK' }}
        </Button>
        <Button v-if="canPay" data-test="upgrade-go" @click="go">
          {{ offer ? `Upgrade to ${offer.plan.name}` : 'See plans' }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import { Sparkles } from '@lucide/vue';
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import { closeLimitPrompt, limitPrompt } from '../limitPrompt';
import { useEntitlements, usePlans } from '../queries';
import { formatPrice } from '../format';
import { offerFor, promptTitle } from '../upgrade';

const router = useRouter();
const { can } = useCurrentWorkspace();
const plans = usePlans();
const entitlements = useEntitlements();

const canPay = computed(() => can('admin'));
const offer = computed(() => offerFor(plans.data.value, entitlements.data.value, limitPrompt.key));

function go() {
  closeLimitPrompt();
  void router.push({ name: 'settings-plan' });
}
</script>
