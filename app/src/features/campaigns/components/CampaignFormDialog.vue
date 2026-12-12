<template>
  <q-dialog
    :model-value="modelValue"
    persistent
    @update:model-value="emit('update:modelValue', $event)"
  >
    <q-card style="width: 560px; max-width: 95vw">
      <q-card-section class="row items-center">
        <div class="text-h6">{{ campaign ? 'Edit campaign' : 'Create a campaign' }}</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>

      <q-form @submit="submit">
        <q-card-section class="q-gutter-md">
          <q-input
            v-model="form.name"
            outlined
            autofocus
            label="Name"
            :maxlength="MAX_NAME"
            hint="Links without a UTM campaign get this name as utm_campaign."
            data-test="campaign-name"
          />
          <q-input
            v-model="form.description"
            outlined
            autogrow
            type="textarea"
            label="Description (optional)"
            :maxlength="MAX_DESCRIPTION"
            data-test="campaign-description"
          />
          <div class="row q-col-gutter-md">
            <div class="col-6">
              <q-input
                v-model="form.startsOn"
                outlined
                type="date"
                label="Starts"
                stack-label
                data-test="campaign-starts"
              />
            </div>
            <div class="col-6">
              <q-input
                v-model="form.endsOn"
                outlined
                type="date"
                label="Ends"
                stack-label
                data-test="campaign-ends"
              />
            </div>
          </div>
          <q-banner v-if="error" class="bg-red-1 text-negative" rounded data-test="form-error">{{
            error
          }}</q-banner>
        </q-card-section>

        <q-card-actions align="right" class="q-pa-md">
          <q-btn v-close-popup flat label="Cancel" no-caps />
          <q-btn
            type="submit"
            color="primary"
            unelevated
            no-caps
            :label="campaign ? 'Save' : 'Create campaign'"
            :loading="busy"
            data-test="save"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import { errorMessage } from '@/api/errors';
import type { Campaign } from '@/api/types';

import {
  campaignFormError,
  emptyCampaignForm,
  formFromCampaign,
  MAX_DESCRIPTION,
  MAX_NAME,
  toCampaignBody,
  toCampaignPatch,
  type CampaignForm,
} from '../form';
import { useCampaignMutations } from '../queries';

const props = defineProps<{ modelValue: boolean; campaign?: Campaign | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [Campaign] }>();

const mutations = useCampaignMutations();
const form = ref<CampaignForm>(emptyCampaignForm());
const error = ref('');
const busy = computed(() => mutations.create.isPending.value || mutations.update.isPending.value);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    form.value = props.campaign ? formFromCampaign(props.campaign) : emptyCampaignForm();
    error.value = '';
  },
  { immediate: true },
);

async function submit() {
  const problem = campaignFormError(form.value);
  if (problem) {
    error.value = problem;
    return;
  }
  error.value = '';
  try {
    const saved = props.campaign
      ? await mutations.update.mutateAsync({
          id: props.campaign.id,
          patch: toCampaignPatch(props.campaign, form.value),
        })
      : await mutations.create.mutateAsync(toCampaignBody(form.value));
    emit('saved', saved);
    emit('update:modelValue', false);
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
