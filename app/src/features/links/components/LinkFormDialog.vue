<template>
  <Dialog :open="modelValue" @update:open="emit('update:modelValue', $event)">
    <DialogContent
      class="max-h-[92vh] overflow-y-auto sm:max-w-160"
      @interact-outside.prevent
      @escape-key-down.prevent
    >
      <DialogHeader>
        <DialogTitle>{{ link ? 'Edit link' : 'Create a new link' }}</DialogTitle>
        <DialogDescription class="sr-only">Link details</DialogDescription>
      </DialogHeader>

      <form class="grid gap-4" novalidate @submit.prevent="submit">
        <LinkFormFields ref="fields" v-model="form" :editing="!!link" :api-error="apiError" />

        <Alert v-if="error" variant="destructive" data-test="form-error">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>

        <DialogFooter>
          <Button type="button" variant="ghost" @click="emit('update:modelValue', false)">
            Cancel
          </Button>
          <LoadingButton type="submit" :loading="busy" data-test="save">
            {{ link ? 'Save' : 'Create link' }}
          </LoadingButton>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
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
import { computed, ref, watch } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import type { Link } from '@/api/types';

import { emptyForm, formFromLink, toCreateBody, toPatch, type LinkForm } from '../form';
import { useLinkMutations } from '../queries';
import LinkFormFields from './LinkFormFields.vue';

const props = defineProps<{ modelValue: boolean; link?: Link | null }>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; saved: [Link] }>();

const mutations = useLinkMutations();

const fields = ref<InstanceType<typeof LinkFormFields> | null>(null);
const form = ref<LinkForm>(emptyForm());
const apiError = ref<ApiError | null>(null);
const error = ref('');
const busy = computed(() => mutations.create.isPending.value || mutations.update.isPending.value);

watch(
  () => props.modelValue,
  (open) => {
    if (!open) return;
    form.value = props.link ? formFromLink(props.link) : emptyForm();
    apiError.value = null;
    error.value = '';
  },
  { immediate: true },
);

async function submit() {
  if (fields.value && !fields.value.validate()) return;
  apiError.value = null;
  error.value = '';
  try {
    const saved = props.link
      ? await mutations.update.mutateAsync({
          id: props.link.id,
          patch: toPatch(form.value, props.link),
        })
      : await mutations.create.mutateAsync(toCreateBody(form.value));
    emit('saved', saved);
    emit('update:modelValue', false);
  } catch (err) {
    if (err instanceof ApiError) {
      apiError.value = err;
      const named = err.fieldErrors.some((e) => e.field);
      error.value = named ? '' : err.message;
    } else {
      error.value = errorMessage(err);
    }
  }
}
</script>
