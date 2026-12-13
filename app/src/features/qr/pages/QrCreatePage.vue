<template>
  <q-page padding>
    <div class="qr-create">
      <div class="row items-center q-mb-sm">
        <div class="text-h5">Create a new QR code</div>
      </div>
      <div class="row items-center q-gutter-sm q-mb-md text-body2" data-test="qr-steps">
        <q-chip
          :color="step === 1 ? 'primary' : 'grey-3'"
          :text-color="step === 1 ? 'white' : 'grey-9'"
          :icon="step > 1 ? 'check' : undefined"
          dense
          >1. Configure code</q-chip
        >
        <q-chip
          :color="step === 2 ? 'primary' : 'grey-3'"
          :text-color="step === 2 ? 'white' : 'grey-9'"
          dense
          >2. Customize design</q-chip
        >
      </div>

      <div class="row q-col-gutter-lg">
        <div class="col-12 col-md-8">
          <q-form ref="formRef" @submit="next">
            <q-card v-show="step === 1" flat bordered class="q-mb-md">
              <q-card-section class="q-gutter-md">
                <div class="text-subtitle1">Code details</div>
                <div v-if="qrLimit != null" class="text-caption text-grey-7" data-test="quota-hint">
                  <template v-if="qrLeft != null">
                    You have {{ qrLeft }} dynamic QR {{ qrLeft === 1 ? 'code' : 'codes' }} left (up
                    to {{ qrLimit }}).
                  </template>
                  <template v-else>Your plan allows {{ qrLimit }} dynamic QR codes.</template>
                  <router-link :to="{ name: 'settings-plan' }">See plans</router-link>
                </div>
                <div>
                  <div class="text-caption text-grey-8 q-mb-xs">Type</div>
                  <q-btn-toggle
                    v-model="form.type"
                    :options="typeOptions"
                    no-caps
                    unelevated
                    toggle-color="primary"
                    class="flex-wrap"
                    data-test="qr-type"
                    @update:model-value="onTypeChange"
                  />
                </div>

                <template v-if="form.type === 'url'">
                  <q-option-group
                    v-model="form.linkMode"
                    inline
                    :options="[
                      { label: 'New short link', value: 'new' },
                      { label: 'An existing link', value: 'existing' },
                    ]"
                  />
                  <template v-if="form.linkMode === 'new'">
                    <q-input
                      v-model="form.destination"
                      label="Destination URL"
                      placeholder="https://example.com/my-long-url"
                      outlined
                      maxlength="2048"
                      :rules="[(v: string) => !!v.trim() || 'Enter the website address']"
                      data-test="qr-destination"
                    />
                    <q-input
                      v-model="form.backHalf"
                      label="Custom back-half (optional)"
                      outlined
                      maxlength="64"
                    />
                  </template>
                  <LinkPicker v-else v-model="form.linkId" />
                  <div class="text-caption text-grey-7">
                    Website codes are dynamic: they hold a short link, so you can change where they
                    lead after printing.
                  </div>
                </template>
                <QrContentFields v-else v-model="form.content" :type="form.type as ContentType" />

                <q-input
                  v-model="form.title"
                  label="Title (optional)"
                  outlined
                  maxlength="255"
                  data-test="qr-title"
                />
              </q-card-section>
            </q-card>

            <q-card v-show="step === 2" flat bordered class="q-mb-md">
              <q-card-section class="q-gutter-md">
                <div class="text-subtitle1">Design your code</div>
                <QrDesignFields v-model="form.design" />
                <div class="text-caption text-grey-7">
                  Add a logo after creating the code, from its card on QR Codes.
                </div>
              </q-card-section>
            </q-card>

            <q-banner
              v-if="error"
              class="bg-red-1 text-negative q-mb-md"
              rounded
              data-test="form-error"
            >
              {{ error }}
            </q-banner>

            <div class="create-footer">
              <q-btn v-if="step === 1" flat no-caps label="Cancel" :to="{ name: 'qr-codes' }" />
              <q-btn v-else flat no-caps icon="arrow_back" label="Back" @click="step = 1" />
              <q-space />
              <q-btn
                v-if="step === 1"
                type="submit"
                outline
                color="primary"
                no-caps
                icon-right="arrow_forward"
                label="Design your code"
                data-test="qr-next"
              />
              <q-btn
                type="button"
                color="primary"
                unelevated
                no-caps
                label="Create QR code"
                :loading="creating"
                data-test="save"
                @click="submit"
              />
            </div>
          </q-form>
        </div>

        <div class="col-12 col-md-4">
          <div class="preview-col">
            <div class="text-subtitle2 text-grey-8 q-mb-sm">Preview</div>
            <QrPreview :dark="form.design.dark" :light="form.design.light" />
          </div>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar, type QForm } from 'quasar';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { QrType } from '@/api/types';
import { useEntitlements, useUsage } from '@/features/billing/queries';
import { remaining } from '@/features/home/home';
import LinkPicker from '@/features/links/components/LinkPicker.vue';
import { normalizeDestination } from '@/features/links/form';

import QrContentFields from '../components/QrContentFields.vue';
import QrDesignFields from '../components/QrDesignFields.vue';
import QrPreview from '../components/QrPreview.vue';
import { defaultContent, emptyQrForm, QR_TYPES, toQrIn, type NewQrForm } from '../content';
import { useQrMutations } from '../queries';

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const { create } = useQrMutations();
const creating = computed(() => create.isPending.value);
const entitlements = useEntitlements();
const qrLimit = computed(() => entitlements.data.value?.limits['qr.dynamic.max'] ?? null);
const usage = useUsage();
const qrLeft = computed(() => remaining(usage.data.value, 'qr.dynamic.max'));

type ContentType = Exclude<QrType, 'url'>;
const typeOptions = QR_TYPES.map((t) => ({ label: t.label, value: t.value, icon: t.icon }));

const form = ref<NewQrForm>(emptyQrForm());
const linkId = Number(route.query.link_id);
if (Number.isInteger(linkId) && linkId > 0) {
  form.value.linkMode = 'existing';
  form.value.linkId = linkId;
}

const formRef = ref<QForm | null>(null);
const step = ref<1 | 2>(1);
const error = ref('');

function onTypeChange(type: QrType) {
  form.value.content = defaultContent(type);
}

function next() {
  step.value = 2;
}

async function submit() {
  error.value = '';
  if (step.value === 1 && formRef.value && !(await formRef.value.validate())) return;
  try {
    await create.mutateAsync(toQrIn(form.value, normalizeDestination));
    $q.notify({ type: 'positive', message: 'QR code created' });
    await router.push({
      name: 'qr-codes',
      query:
        form.value.linkMode === 'existing' && form.value.linkId
          ? { link_id: form.value.linkId }
          : {},
    });
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>

<style scoped>
.qr-create {
  max-width: 1040px;
  margin: 0 auto;
}
.preview-col {
  position: sticky;
  top: 72px;
  display: flex;
  flex-direction: column;
  align-items: center;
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
