<template>
  <div>
    <h2 class="mb-2 text-lg font-medium">Profile</h2>
    <Alert v-if="profile.isError.value" variant="destructive">
      <AlertDescription>{{ errorMessage(profile.error.value) }}</AlertDescription>
    </Alert>
    <Card v-else class="shadow-none">
      <form @submit.prevent="save">
        <CardContent class="grid gap-4">
          <FormField #default="{ id }" label="Email" hint="Your sign-in address">
            <Input :id="id" :model-value="me?.email ?? ''" readonly />
          </FormField>
          <FormField
            #default="{ id, invalid }"
            label="Display name"
            :hint="'Shown to people in your workspaces'"
            :error="fieldError('display_name')"
          >
            <Input
              :id="id"
              v-model="displayName"
              maxlength="100"
              :aria-invalid="invalid"
              data-test="display-name"
            />
          </FormField>
          <div class="grid gap-4 sm:grid-cols-2">
            <FormField #default="{ id }" label="First name">
              <Input :id="id" v-model="givenName" maxlength="100" />
            </FormField>
            <FormField #default="{ id }" label="Last name">
              <Input :id="id" v-model="familyName" maxlength="100" />
            </FormField>
          </div>
          <FormField
            #default="{ id, invalid }"
            label="Phone (optional)"
            hint="International format, for your workspace's contacts. Not used to sign in."
            :error="fieldError('phone')"
          >
            <Input
              :id="id"
              v-model="phone"
              :placeholder="PHONE_PLACEHOLDER"
              :aria-invalid="invalid"
              data-test="phone"
            />
          </FormField>
          <TimeZoneSelect v-model="form.timezone" label="Your time zone" clearable />
          <FormField
            #default="{ id }"
            label="Language"
            hint="ToloLink is in English for now; this records your preference."
          >
            <div class="flex items-center gap-1">
              <Select
                :model-value="form.locale ?? undefined"
                @update:model-value="(v) => (form.locale = typeof v === 'string' ? v : null)"
              >
                <SelectTrigger :id="id" class="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="l in LOCALES" :key="l.value" :value="l.value">{{
                    l.label
                  }}</SelectItem>
                </SelectContent>
              </Select>
              <Button
                v-if="form.locale"
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Clear language"
                @click="form.locale = null"
              >
                <X />
              </Button>
            </div>
          </FormField>
        </CardContent>
        <CardFooter>
          <LoadingButton
            type="submit"
            :loading="update.isPending.value"
            :disabled="profile.isLoading.value"
            data-test="save-profile"
          >
            Save profile
          </LoadingButton>
        </CardFooter>
      </form>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { X } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { notify } from '@/lib/dialogs';
import { computed, reactive, ref, watch, type WritableComputedRef } from 'vue';

import { ApiError, errorMessage } from '@/api/errors';
import type { Profile } from '@/api/types';
import { useMe } from '@/features/auth/queries';

import TimeZoneSelect from '../components/TimeZoneSelect.vue';
import { useProfile, useUpdateProfile } from '../queries';

const LOCALES = [
  { label: 'English', value: 'en' },
  { label: 'አማርኛ (Amharic)', value: 'am-ET' },
];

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

// Text fields keep `null` for "empty" in the form; the inputs work with strings.
function text(field: Field): WritableComputedRef<string> {
  return computed({
    get: () => form[field] ?? '',
    set: (v) => (form[field] = v),
  });
}
const displayName = text('display_name');
const givenName = text('given_name');
const familyName = text('family_name');
const phone = text('phone');
const PHONE_PLACEHOLDER = '+251911234567';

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
    notify({ type: 'positive', message: 'Profile saved' });
  } catch (err) {
    if (err instanceof ApiError) apiError.value = err;
    notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
