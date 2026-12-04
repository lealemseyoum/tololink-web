<template>
  <div class="q-gutter-y-lg">
    <section>
      <div class="text-h6 q-mb-sm">Workspace</div>
      <q-card flat bordered>
        <q-form @submit="saveName">
          <q-card-section class="q-gutter-md">
            <q-input
              v-model="name"
              label="Workspace name"
              outlined
              maxlength="200"
              :readonly="!isAdmin"
              :rules="[(v) => !!(v && v.trim()) || 'Enter a name']"
              data-test="workspace-name-input"
            />
          </q-card-section>
          <q-card-actions v-if="isAdmin" class="q-px-md q-pb-md">
            <q-btn
              type="submit"
              color="primary"
              unelevated
              no-caps
              label="Save name"
              :disable="!name.trim() || name.trim() === workspace?.name"
              :loading="mutations.rename.isPending.value"
              data-test="save-name"
            />
          </q-card-actions>
        </q-form>
      </q-card>
    </section>

    <section>
      <div class="text-h6 q-mb-sm">Time zone</div>
      <q-card flat bordered>
        <q-card-section class="q-gutter-md">
          <div class="text-grey-8">
            Days in exports and daily summaries start at midnight in this time zone. Reports on
            screen use your device's time zone.
          </div>
          <TimeZoneSelect
            v-model="timeZone"
            label="Workspace time zone"
            :readonly="!isAdmin"
            data-test="workspace-tz"
          />
        </q-card-section>
        <q-card-actions v-if="isAdmin" class="q-px-md q-pb-md">
          <q-btn
            color="primary"
            unelevated
            no-caps
            label="Save time zone"
            :disable="!timeZone || timeZone === tz.data.value"
            :loading="mutations.timeZone.isPending.value"
            data-test="save-tz"
            @click="saveTimeZone"
          />
        </q-card-actions>
      </q-card>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref, watch } from 'vue';

import { errorMessage } from '@/api/errors';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import TimeZoneSelect from '../components/TimeZoneSelect.vue';
import { useTimeZone, useWorkspaceGeneralMutations } from '../queries';

const $q = useQuasar();
const { workspace, can } = useCurrentWorkspace();
const isAdmin = computed(() => can('admin'));
const tz = useTimeZone();
const mutations = useWorkspaceGeneralMutations();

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

async function saveName() {
  try {
    await mutations.rename.mutateAsync(name.value.trim());
    $q.notify({ type: 'positive', message: 'Workspace renamed' });
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}

async function saveTimeZone() {
  if (!timeZone.value) return;
  try {
    await mutations.timeZone.mutateAsync(timeZone.value);
    $q.notify({ type: 'positive', message: 'Time zone saved' });
  } catch (err) {
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
