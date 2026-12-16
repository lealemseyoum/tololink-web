<template>
  <div class="p-4">
    <form class="mx-auto max-w-190 pb-6" novalidate @submit.prevent="submit">
      <div class="mb-4 flex items-center">
        <h1 class="flex-1 text-2xl font-medium">Create a new link</h1>
        <Button as-child variant="ghost" class="text-primary">
          <router-link :to="{ name: 'links-import' }"><FileUp /> Import</router-link>
        </Button>
      </div>

      <Card class="mb-4 shadow-none">
        <CardHeader>
          <CardTitle class="text-base">Link details</CardTitle>
          <div
            v-if="monthlyLimit != null"
            class="text-muted-foreground text-xs"
            data-test="quota-hint"
          >
            <template v-if="linksLeft != null">
              You have {{ linksLeft }} {{ linksLeft === 1 ? 'link' : 'links' }} left this month ({{
                monthlyLimit
              }}
              new links a month).
            </template>
            <template v-else>Your plan allows {{ monthlyLimit }} new links a month.</template>
            <router-link class="text-primary hover:underline" :to="{ name: 'settings-plan' }"
              >See plans</router-link
            >
          </div>
        </CardHeader>
        <CardContent>
          <LinkFormFields ref="fields" v-model="form" :api-error="apiError" />
        </CardContent>
      </Card>

      <Card class="mb-4 shadow-none">
        <CardHeader>
          <CardTitle class="text-base">Sharing options</CardTitle>
        </CardHeader>
        <CardContent>
          <label class="flex items-center gap-3">
            <QrCode class="text-primary size-5" />
            <span class="flex-1">
              <span class="block">Generate a QR code</span>
              <span class="text-muted-foreground block text-xs">
                A dynamic code for this link, in black and white. Change its design later on QR
                Codes.
              </span>
            </span>
            <Switch v-model="withQr" data-test="with-qr" />
          </label>
        </CardContent>
      </Card>

      <Alert v-if="error" variant="destructive" class="mb-4" data-test="form-error">
        <AlertDescription>{{ error }}</AlertDescription>
      </Alert>

      <div
        class="bg-background sticky bottom-0 flex items-center gap-2 rounded-md border px-4 py-3"
      >
        <Button as-child variant="ghost"
          ><router-link :to="{ name: 'links' }">Cancel</router-link></Button
        >
        <div class="flex-1" />
        <LoadingButton type="submit" :loading="busy" data-test="save">
          Create your link
        </LoadingButton>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { FileUp, QrCode } from '@lucide/vue';

import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { notify } from '@/lib/dialogs';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { ApiError, errorMessage } from '@/api/errors';
import { useEntitlements, useUsage } from '@/features/billing/queries';
import { remaining } from '@/features/home/home';
import { emptyQrForm, toQrIn } from '@/features/qr/content';
import { useQrMutations } from '@/features/qr/queries';
import { copyText } from '@/shared/clipboard';
import { displayUrl } from '@/shared/format';

import LinkFormFields from '../components/LinkFormFields.vue';
import { emptyForm, normalizeDestination, toCreateBody, type LinkForm } from '../form';
import { useLinkMutations } from '../queries';

const router = useRouter();
const links = useLinkMutations();
const qrs = useQrMutations();
const entitlements = useEntitlements();
const monthlyLimit = computed(() => entitlements.data.value?.limits['links.per_month'] ?? null);
const usage = useUsage();
const linksLeft = computed(() => remaining(usage.data.value, 'links.per_month'));

const fields = ref<InstanceType<typeof LinkFormFields> | null>(null);
const form = ref<LinkForm>(emptyForm());
const withQr = ref(false);
const apiError = ref<ApiError | null>(null);
const error = ref('');
const busy = computed(() => links.create.isPending.value || qrs.create.isPending.value);

async function submit() {
  if (fields.value && !fields.value.validate()) return;
  apiError.value = null;
  error.value = '';
  let link;
  try {
    link = await links.create.mutateAsync(toCreateBody(form.value));
  } catch (err) {
    if (err instanceof ApiError) {
      apiError.value = err;
      error.value = err.fieldErrors.some((e) => e.field) ? '' : err.message;
    } else {
      error.value = errorMessage(err);
    }
    return;
  }
  void copyText(link.short_url, `Created and copied ${displayUrl(link.short_url)}`);
  if (withQr.value) {
    const qrForm = { ...emptyQrForm(), title: form.value.title, linkMode: 'existing' as const };
    qrForm.linkId = link.id;
    try {
      await qrs.create.mutateAsync(toQrIn(qrForm, normalizeDestination));
    } catch (err) {
      notify({
        type: 'negative',
        message: `The link was created, but not its QR code: ${errorMessage(err)}`,
      });
    }
  }
  await router.push({ name: 'link-details', params: { id: link.id } });
}
</script>
