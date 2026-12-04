<template>
  <div>
    <div class="text-h6 q-mb-sm">Profile</div>
    <q-banner v-if="profile.isError.value" class="bg-red-1 text-negative" rounded>{{
      errorMessage(profile.error.value)
    }}</q-banner>
    <q-card v-else flat bordered>
      <q-form @submit="save">
        <q-card-section class="q-gutter-md">
          <q-input
            :model-value="me?.email ?? ''"
            label="Email"
            outlined
            readonly
            hint="Your sign-in address"
          />
          <q-input
            v-model="form.display_name"
            label="Display name"
            outlined
            maxlength="100"
            hint="Shown to people in your workspaces"
            :error="!!fieldError('display_name')"
            :error-message="fieldError('display_name')"
            data-test="display-name"
          />
          <div class="row q-col-gutter-md">
            <div class="col-12 col-sm-6">
              <q-input v-model="form.given_name" label="First name" outlined maxlength="100" />
            </div>
            <div class="col-12 col-sm-6">
              <q-input v-model="form.family_name" label="Last name" outlined maxlength="100" />
            </div>
          </div>
          <q-input
            v-model="form.phone"
            label="Phone (optional)"
            outlined
            placeholder="+251911234567"
            hint="International format, for your workspace's contacts. Not used to sign in."
            :error="!!fieldError('phone')"
            :error-message="fieldError('phone')"
            data-test="phone"
          />
          <TimeZoneSelect v-model="form.timezone" label="Your time zone" clearable />
          <q-select
            v-model="form.locale"
            :options="LOCALES"
            emit-value
            map-options
            outlined
            clearable
            label="Language"
            hint="ToloLink is in English for now; this records your preference."
          />
        </q-card-section>
        <q-card-actions class="q-px-md q-pb-md">
          <q-btn
            type="submit"
            color="primary"
            unelevated
            no-caps
            label="Save profile"
            :loading="update.isPending.value"
            :disable="profile.isLoading.value"
            data-test="save-profile"
          />
        </q-card-actions>
      </q-form>
    </q-card>
  </div>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { reactive, ref, watch } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import type { Profile } from '@/api/types';
import { useMe } from '@/features/auth/queries';

import TimeZoneSelect from '../components/TimeZoneSelect.vue';
import { useProfile, useUpdateProfile } from '../queries';

const LOCALES = [
  { label: 'English', value: 'en' },
  { label: 'አማርኛ (Amharic)', value: 'am-ET' },
];

const $q = useQuasar();
const { data: me } = useMe();
const profile = useProfile();
const update = useUpdateProfile();
const apiError = ref<ApiError | null>(null);

const FIELDS = [
  'display_name',
  'given_name',
  'family_name',
  'phone',
  'timezone',
  'locale',
] as const;
type Field = (typeof FIELDS)[number];
const form = reactive<Record<Field, string | null>>({
  display_name: null,
  given_name: null,
  family_name: null,
  phone: null,
  timezone: null,
  locale: null,
});

watch(
  () => profile.data.value,
  (p) => {
    if (!p) return;
    for (const f of FIELDS) form[f] = p[f] ?? null;
  },
  { immediate: true },
);

function fieldError(field: string): string | undefined {
  return apiError.value?.fieldMessage(field);
}

async function save() {
  apiError.value = null;
  // Empty inputs clear the field on the server.
  const patch: Partial<Profile> = {};
  for (const f of FIELDS) {
    const v = typeof form[f] === 'string' ? form[f].trim() : form[f];
    patch[f] = v ? v : null;
  }
  try {
    await update.mutateAsync(patch);
    $q.notify({ type: 'positive', message: 'Profile saved' });
  } catch (err) {
    if (err instanceof ApiError) apiError.value = err;
    $q.notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
