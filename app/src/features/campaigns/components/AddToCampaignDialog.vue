<template>
  <Dialog :open="modelValue" @update:open="emit('update:modelValue', $event)">
    <DialogContent class="sm:max-w-120" data-test="add-to-campaign">
      <DialogHeader>
        <DialogTitle>Add to campaign</DialogTitle>
        <DialogDescription>{{ subject }}</DialogDescription>
      </DialogHeader>

      <div class="grid gap-4">
        <FormField #default="{ id }" label="Campaign">
          <Select v-model="campaignId">
            <SelectTrigger :id="id" class="w-full" data-test="campaign-select">
              <SelectValue
                :placeholder="campaigns.isLoading.value ? 'Loading…' : 'Choose a campaign'"
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="o in options" :key="o.id" :value="o.id">{{ o.name }}</SelectItem>
              <div v-if="!options.length" class="text-muted-foreground p-2 text-sm">
                No campaigns yet. Create one below.
              </div>
            </SelectContent>
          </Select>
        </FormField>
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="text-primary"
            data-test="new-campaign"
            @click="createOpen = true"
          >
            <Plus /> New campaign
          </Button>
        </div>
        <div class="text-muted-foreground text-xs">
          An item is in one campaign at a time, so adding it here moves it out of any other.
        </div>
        <Alert v-if="error" variant="destructive">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" @click="emit('update:modelValue', false)"
          >Cancel</Button
        >
        <LoadingButton
          :disabled="!campaignId"
          :loading="busy"
          data-test="add-to-campaign-save"
          @click="add"
        >
          Add
        </LoadingButton>
      </DialogFooter>
    </DialogContent>
  </Dialog>
  <CampaignFormDialog v-model="createOpen" @saved="(c) => (campaignId = c.id)" />
</template>

<script setup lang="ts">
import { Plus } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { computed, ref, watch } from 'vue';

import { errorMessage } from '@/api/errors';
import type { Campaign } from '@/api/types';

import { useCampaignMutations, useCampaigns } from '../queries';
import CampaignFormDialog from './CampaignFormDialog.vue';

/** Links (`linkIds`) or pages (`pageIds`) to put in a campaign; QR codes go in as their links. */
const props = withDefaults(
  defineProps<{ modelValue: boolean; linkIds?: number[]; pageIds?: string[]; subject: string }>(),
  { linkIds: () => [], pageIds: () => [] },
);
const emit = defineEmits<{ 'update:modelValue': [boolean]; added: [Campaign] }>();

const campaigns = useCampaigns();
const mutations = useCampaignMutations();
const options = computed(() => campaigns.data.value ?? []);
const campaignId = ref<string | undefined>(undefined);
const createOpen = ref(false);
const error = ref('');
const busy = computed(
  () => mutations.addLinks.isPending.value || mutations.addPages.isPending.value,
);

watch(
  () => props.modelValue,
  (open) => {
    if (open) error.value = '';
  },
);

async function add() {
  if (!campaignId.value) return;
  try {
    let campaign: Campaign | undefined;
    if (props.linkIds.length)
      campaign = await mutations.addLinks.mutateAsync({
        id: campaignId.value,
        linkIds: props.linkIds,
      });
    if (props.pageIds.length)
      campaign = await mutations.addPages.mutateAsync({
        id: campaignId.value,
        pageIds: props.pageIds,
      });
    if (campaign) emit('added', campaign);
    emit('update:modelValue', false);
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
