<template>
  <q-page padding class="create-page">
    <q-form class="create-form" @submit="submit">
      <div class="row items-center q-mb-md">
        <div class="text-h5">Create a new link</div>
        <q-space />
        <q-btn
          flat
          dense
          no-caps
          color="primary"
          icon="upload_file"
          label="Import"
          :to="{ name: 'links-import' }"
        />
      </div>

      <q-card flat bordered class="q-mb-md">
        <q-card-section>
          <div class="text-subtitle1">Link details</div>
          <div v-if="monthlyLimit != null" class="text-caption text-grey-7" data-test="quota-hint">
            <template v-if="linksLeft != null">
              You have {{ linksLeft }} {{ linksLeft === 1 ? 'link' : 'links' }} left this month ({{
                monthlyLimit
              }}
              new links a month).
            </template>
            <template v-else>Your plan allows {{ monthlyLimit }} new links a month.</template>
            <router-link :to="{ name: 'settings-plan' }">See plans</router-link>
          </div>
        </q-card-section>
        <q-card-section class="q-pt-none">
          <LinkFormFields v-model="form" :api-error="apiError" />
        </q-card-section>
      </q-card>

      <q-card flat bordered class="q-mb-md">
        <q-card-section>
          <div class="text-subtitle1">Sharing options</div>
        </q-card-section>
        <q-item tag="label">
          <q-item-section avatar><q-icon name="qr_code_2" color="primary" /></q-item-section>
          <q-item-section>
            <q-item-label>Generate a QR code</q-item-label>
            <q-item-label caption>
              A dynamic code for this link, in black and white. Change its design later on QR Codes.
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-toggle v-model="withQr" data-test="with-qr" />
          </q-item-section>
        </q-item>
      </q-card>

      <q-banner v-if="error" class="bg-red-1 text-negative q-mb-md" rounded data-test="form-error">
        {{ error }}
      </q-banner>

      <div class="create-footer">
        <q-btn flat no-caps label="Cancel" :to="{ name: 'links' }" />
        <q-space />
        <q-btn
          type="submit"
          color="primary"
          unelevated
          no-caps
          label="Create your link"
          :loading="busy"
          data-test="save"
        />
      </div>
    </q-form>
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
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

const $q = useQuasar();
const router = useRouter();
const links = useLinkMutations();
const qrs = useQrMutations();
const entitlements = useEntitlements();
const monthlyLimit = computed(() => entitlements.data.value?.limits['links.per_month'] ?? null);
const usage = useUsage();
const linksLeft = computed(() => remaining(usage.data.value, 'links.per_month'));

const form = ref<LinkForm>(emptyForm());
const withQr = ref(false);
const apiError = ref<ApiError | null>(null);
const error = ref('');
const busy = computed(() => links.create.isPending.value || qrs.create.isPending.value);

async function submit() {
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
      $q.notify({
        type: 'negative',
        message: `The link was created, but not its QR code: ${errorMessage(err)}`,
      });
    }
  }
  await router.push({ name: 'link-details', params: { id: link.id } });
}
</script>

<style scoped>
.create-form {
  max-width: 760px;
  margin: 0 auto;
  padding-bottom: 72px;
}
.create-footer {
  position: sticky;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: white;
  border: 1px solid rgba(0, 0, 0, 0.12);
  border-radius: 4px;
}
</style>
