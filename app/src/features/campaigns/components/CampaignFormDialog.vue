<template>
  <Dialog :open="modelValue" @update:open="emit('update:modelValue', $event)">
    <DialogContent class="sm:max-w-140" @interact-outside.prevent @escape-key-down.prevent>
      <DialogHeader>
        <DialogTitle>{{ campaign ? 'Edit campaign' : 'Create a campaign' }}</DialogTitle>
        <DialogDescription class="sr-only">Campaign details</DialogDescription>
      </DialogHeader>

      <form class="grid gap-4" novalidate @submit.prevent="submit">
        <FormField
          #default="{ id }"
          label="Name"
          hint="Links without a UTM campaign get this name as utm_campaign."
        >
          <Input
            :id="id"
            v-model="form.name"
            autofocus
            :maxlength="MAX_NAME"
            data-test="campaign-name"
          />
        </FormField>
        <FormField #default="{ id }" label="Description (optional)">
          <Textarea
            :id="id"
            v-model="form.description"
            :maxlength="MAX_DESCRIPTION"
            data-test="campaign-description"
          />
        </FormField>
        <div class="grid grid-cols-2 gap-4">
          <FormField #default="{ id }" label="Starts">
            <Input :id="id" v-model="form.startsOn" type="date" data-test="campaign-starts" />
          </FormField>
          <FormField #default="{ id }" label="Ends">
            <Input :id="id" v-model="form.endsOn" type="date" data-test="campaign-ends" />
          </FormField>
        </div>
        <Alert v-if="error" variant="destructive" data-test="form-error">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="emit('update:modelValue', false)"
            >Cancel</Button
          >
          <LoadingButton type="submit" :loading="busy" data-test="save">
            {{ campaign ? 'Save' : 'Create campaign' }}
          </LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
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
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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

const props = defineProps<{
  modelValue: boolean;
  campaign?: Campaign | null;
  /** For a new campaign: the name and description to start with. */
  preset?: { name: string; description: string } | null;
}>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [Campaign] }>();

const mutations = useCampaignMutations();
const form = ref<CampaignForm>(emptyCampaignForm());
const error = ref('');
const busy = computed(() => mutations.create.isPending.value || mutations.update.isPending.value);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    form.value = props.campaign
      ? formFromCampaign(props.campaign)
      : { ...emptyCampaignForm(), ...props.preset };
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
