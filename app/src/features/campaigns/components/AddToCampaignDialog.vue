<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card style="width: 480px; max-width: 95vw" data-test="add-to-campaign">
      <q-card-section class="row items-center">
        <div class="text-h6">Add to campaign</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>

      <q-card-section class="q-gutter-md">
        <div class="text-body2 text-grey-8">{{ subject }}</div>
        <q-select
          v-model="campaignId"
          :options="options"
          option-value="id"
          option-label="name"
          emit-value
          map-options
          outlined
          label="Campaign"
          :loading="campaigns.isLoading.value"
          data-test="campaign-select"
        >
          <template #no-option>
            <q-item
              ><q-item-section class="text-grey"
                >No campaigns yet. Create one below.</q-item-section
              ></q-item
            >
          </template>
        </q-select>
        <q-btn
          flat
          dense
          no-caps
          color="primary"
          icon="add"
          label="New campaign"
          data-test="new-campaign"
          @click="createOpen = true"
        />
        <div class="text-caption text-grey-7">
          An item is in one campaign at a time, so adding it here moves it out of any other.
        </div>
        <q-banner v-if="error" class="bg-red-1 text-negative" rounded>{{ error }}</q-banner>
      </q-card-section>

      <q-card-actions align="right" class="q-pa-md">
        <q-btn v-close-popup flat label="Cancel" no-caps />
        <q-btn
          color="primary"
          unelevated
          no-caps
          label="Add"
          :disable="!campaignId"
          :loading="busy"
          data-test="add-to-campaign-save"
          @click="add"
        />
      </q-card-actions>
    </q-card>
    <CampaignFormDialog v-model="createOpen" @saved="(c) => (campaignId = c.id)" />
  </q-dialog>
</template>

<script setup lang="ts">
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
const campaignId = ref<string | null>(null);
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
