<template>
  <div class="grid gap-6">
    <section>
      <h2 class="mb-2 text-lg font-medium">Workspace</h2>
      <Card class="shadow-none">
        <form novalidate @submit.prevent="onSaveName">
          <CardContent>
            <FormField #default="{ id, invalid }" label="Workspace name" :error="errors.name">
              <Input
                :id="id"
                v-model="name"
                maxlength="200"
                :readonly="!isAdmin"
                :aria-invalid="invalid"
                data-test="workspace-name-input"
              />
            </FormField>
          </CardContent>
          <CardFooter v-if="isAdmin" class="mt-4">
            <LoadingButton
              type="submit"
              :disabled="!name.trim() || name.trim() === workspace?.name"
              :loading="mutations.rename.isPending.value"
              data-test="save-name"
            >
              Save name
            </LoadingButton>
          </CardFooter>
        </form>
      </Card>
    </section>

    <section>
      <h2 class="mb-2 text-lg font-medium">Time zone</h2>
      <Card class="shadow-none">
        <CardContent class="grid gap-4">
          <div class="text-muted-foreground text-sm">
            Days in exports and daily summaries start at midnight in this time zone. Reports on
            screen use your device's time zone.
          </div>
          <TimeZoneSelect
            v-model="timeZone"
            label="Workspace time zone"
            :readonly="!isAdmin"
            data-test="workspace-tz"
          />
        </CardContent>
        <CardFooter v-if="isAdmin" class="mt-4">
          <LoadingButton
            :disabled="!timeZone || timeZone === tz.data.value"
            :loading="mutations.timeZone.isPending.value"
            data-test="save-tz"
            @click="saveTimeZone"
          >
            Save time zone
          </LoadingButton>
        </CardFooter>
      </Card>
    </section>
  </div>
</template>

<script setup lang="ts">
import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useValidation } from '@/composables/useValidation';
import { notify } from '@/lib/dialogs';
import { computed, ref, watch } from 'vue';

import { errorMessage } from '@/api/errors';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import TimeZoneSelect from '../components/TimeZoneSelect.vue';
import { useTimeZone, useWorkspaceGeneralMutations } from '../queries';

const { workspace, can } = useCurrentWorkspace();
const isAdmin = computed(() => can('admin'));
const tz = useTimeZone();
const mutations = useWorkspaceGeneralMutations();

const { errors, validate } = useValidation();
const name = ref('');
const timeZone = ref<string | null>(null);
watch(
  () => workspace.value?.name,
  (n) => (name.value = n ?? ''),
  { immediate: true },
);
watch(
  () => tz.data.value,
  (v) => (timeZone.value = v ?? null),
  { immediate: true },
);

function onSaveName() {
  if (validate({ name: !name.value.trim() && 'Enter a name' })) void saveName();
}

async function saveName() {
  try {
    await mutations.rename.mutateAsync(name.value.trim());
    notify({ type: 'positive', message: 'Workspace renamed' });
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}

async function saveTimeZone() {
  if (!timeZone.value) return;
  try {
    await mutations.timeZone.mutateAsync(timeZone.value);
    notify({ type: 'positive', message: 'Time zone saved' });
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
