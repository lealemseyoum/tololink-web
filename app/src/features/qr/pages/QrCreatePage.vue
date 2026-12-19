<template>
  <div class="p-4">
    <div class="mx-auto max-w-260">
      <h1 class="mb-2 text-2xl font-medium">Create a new QR code</h1>
      <div class="mb-4 flex items-center gap-2 text-sm" data-test="qr-steps">
        <Badge :variant="step === 1 ? 'default' : 'secondary'" class="gap-1 px-3 py-1">
          <Check v-if="step > 1" class="size-3" />1. Configure code
        </Badge>
        <Badge :variant="step === 2 ? 'default' : 'secondary'" class="px-3 py-1">
          2. Customize design
        </Badge>
      </div>

      <div class="grid gap-6 md:grid-cols-12">
        <div class="md:col-span-8">
          <form novalidate @submit.prevent="next">
            <Card v-show="step === 1" class="mb-4 shadow-none">
              <CardContent class="grid gap-4">
                <div class="font-medium">Code details</div>
                <div
                  v-if="qrLimit != null"
                  class="text-muted-foreground text-xs"
                  data-test="quota-hint"
                >
                  <template v-if="qrLeft != null">
                    You have {{ qrLeft }} dynamic QR {{ qrLeft === 1 ? 'code' : 'codes' }} left (up
                    to {{ qrLimit }}).
                  </template>
                  <template v-else>Your plan allows {{ qrLimit }} dynamic QR codes.</template>
                  <router-link class="text-primary hover:underline" :to="{ name: 'settings-plan' }"
                    >See plans</router-link
                  >
                </div>
                <div>
                  <div class="text-muted-foreground mb-1 text-xs">Type</div>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    class="flex-wrap"
                    :model-value="form.type"
                    data-test="qr-type"
                    @update:model-value="onTypeChange"
                  >
                    <ToggleGroupItem v-for="o in typeOptions" :key="o.value" :value="o.value">
                      <component :is="QR_TYPE_ICONS[o.value]" />{{ o.label }}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>

                <template v-if="form.type === 'url'">
                  <RadioGroup v-model="form.linkMode" class="flex gap-6" aria-label="Link">
                    <label class="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="new" /> New short link
                    </label>
                    <label class="flex items-center gap-2 text-sm">
                      <RadioGroupItem value="existing" /> An existing link
                    </label>
                  </RadioGroup>
                  <template v-if="form.linkMode === 'new'">
                    <FormField
                      #default="{ id, invalid }"
                      label="Destination URL"
                      :error="errors.destination"
                    >
                      <Input
                        :id="id"
                        v-model="form.destination"
                        :placeholder="URL_PLACEHOLDER"
                        maxlength="2048"
                        :aria-invalid="invalid"
                        data-test="qr-destination"
                      />
                    </FormField>
                    <FormField #default="{ id }" label="Custom back-half (optional)">
                      <Input :id="id" v-model="form.backHalf" maxlength="64" />
                    </FormField>
                  </template>
                  <LinkPicker v-else v-model="form.linkId" no-products :error="errors.link" />
                  <div class="text-muted-foreground text-xs">
                    Website codes are dynamic: they hold a short link, so you can change where they
                    lead after printing.
                  </div>
                </template>
                <QrContentFields
                  v-else
                  ref="contentFields"
                  v-model="form.content"
                  :type="form.type as ContentType"
                  :only="productLink ? ['expiry'] : undefined"
                />
                <template v-if="form.type === 'gs1_digital_link'">
                  <div v-if="productLink" class="text-sm" data-test="product-link">
                    For the product link <b>{{ displayUrl(productLink.short_url) }}</b>.
                  </div>
                  <FormField
                    v-else
                    #default="{ id, invalid }"
                    label="Destination URL"
                    :error="errors.destination"
                  >
                    <Input
                      :id="id"
                      v-model="form.destination"
                      :placeholder="URL_PLACEHOLDER"
                      maxlength="2048"
                      :aria-invalid="invalid"
                      data-test="qr-destination"
                    />
                  </FormField>
                  <div class="text-muted-foreground text-xs">
                    A GS1 Digital Link code for packaging. Phones open your destination, which you
                    can change after printing. The product details can't change. Before you rely on
                    checkout scanning, test a printed code with your retailer.
                  </div>
                </template>

                <FormField #default="{ id }" label="Title (optional)">
                  <Input :id="id" v-model="form.title" maxlength="255" data-test="qr-title" />
                </FormField>
              </CardContent>
            </Card>

            <Card v-show="step === 2" class="mb-4 shadow-none">
              <CardContent class="grid gap-4">
                <div class="font-medium">Design your code</div>
                <QrDesignFields v-model="form.design" />
                <div class="text-muted-foreground text-xs">
                  Add a logo after creating the code, from its card on QR Codes.
                </div>
              </CardContent>
            </Card>

            <Alert v-if="error" variant="destructive" class="mb-4" data-test="form-error">
              <AlertDescription>{{ error }}</AlertDescription>
            </Alert>

            <div
              class="bg-background sticky bottom-0 flex items-center gap-2 rounded-md border px-4 py-3"
            >
              <Button v-if="step === 1" as-child variant="ghost">
                <router-link :to="{ name: 'qr-codes' }">Cancel</router-link>
              </Button>
              <Button v-else type="button" variant="ghost" @click="step = 1"
                ><ArrowLeft /> Back</Button
              >
              <div class="flex-1" />
              <Button
                v-if="step === 1"
                type="submit"
                variant="outline"
                class="text-primary"
                data-test="qr-next"
              >
                Design your code <ArrowRight />
              </Button>
              <LoadingButton type="button" :loading="creating" data-test="save" @click="submit">
                Create QR code
              </LoadingButton>
            </div>
          </form>
        </div>

        <div class="md:col-span-4">
          <div class="sticky top-18 flex flex-col items-center">
            <div class="text-muted-foreground mb-2 text-sm font-medium">Preview</div>
            <QrPreview :dark="form.design.dark" :light="form.design.light" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeft, ArrowRight, Check } from '@lucide/vue';

import FormField from '@/components/FormField.vue';
import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useValidation } from '@/composables/useValidation';
import { notify } from '@/lib/dialogs';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { QrType } from '@/api/types';
import { useEntitlements, useUsage } from '@/features/billing/queries';
import { remaining } from '@/features/home/home';
import LinkPicker from '@/features/links/components/LinkPicker.vue';
import { normalizeDestination } from '@/features/links/form';
import { useLink } from '@/features/links/queries';
import { displayUrl } from '@/shared/format';

import QrContentFields from '../components/QrContentFields.vue';
import QrDesignFields from '../components/QrDesignFields.vue';
import QrPreview from '../components/QrPreview.vue';
import { defaultContent, emptyQrForm, QR_TYPES, toQrIn, type NewQrForm } from '../content';
import { QR_TYPE_ICONS } from '../components/icons';
import { useQrMutations } from '../queries';

const route = useRoute();
const router = useRouter();
const { create } = useQrMutations();
const creating = computed(() => create.isPending.value);
const entitlements = useEntitlements();
const qrLimit = computed(() => entitlements.data.value?.limits['qr.dynamic.max'] ?? null);
const usage = useUsage();
const qrLeft = computed(() => remaining(usage.data.value, 'qr.dynamic.max'));

type ContentType = Exclude<QrType, 'url'>;
const typeOptions = QR_TYPES.map((t) => ({ label: t.label, value: t.value }));
// Kept out of the template: vue-tsc mis-parses a `//` inside an attribute value.
const URL_PLACEHOLDER = 'https://example.com/my-long-url';

const form = ref<NewQrForm>(emptyQrForm());
// The empty list's cards open the form on a type (?type=wifi).
const wantedType = QR_TYPES.find((t) => t.value === route.query.type)?.value;
if (wantedType) {
  form.value.type = wantedType;
  form.value.content = defaultContent(wantedType);
}
const linkId = Number(route.query.link_id);
if (Number.isInteger(linkId) && linkId > 0) {
  form.value.linkMode = 'existing';
  form.value.linkId = linkId;
}

const contentFields = ref<InstanceType<typeof QrContentFields> | null>(null);
const { errors, validate } = useValidation();
const step = ref<1 | 2>(1);
const error = ref('');

function onTypeChange(value: unknown) {
  if (typeof value !== 'string' || !value) return; // a chosen type cannot be unchosen
  const type = value as QrType;
  form.value.type = type;
  if (type === 'gs1_digital_link') form.value.linkMode = 'new';
  form.value.content = defaultContent(type);
}

// Opened for a link: a product link takes a product code, whose details come from the link.
const wantedLink = useLink(() => (Number.isInteger(linkId) && linkId > 0 ? linkId : null));
const productLink = computed(() => {
  const link = wantedLink.data.value;
  return link?.kind === 'gs1' && form.value.linkMode === 'existing' && form.value.linkId === link.id
    ? link
    : null;
});
watch(productLink, (link) => {
  if (!link) return;
  form.value.type = 'gs1_digital_link';
  form.value.content = { expiry: '' };
});

/** Checks the code's details (step 1); shows the messages under the fields. */
function validateDetails(): boolean {
  const f = form.value;
  if (f.type !== 'url') {
    const contentOk = contentFields.value?.validate() ?? true;
    const needsUrl = f.type === 'gs1_digital_link' && !productLink.value;
    const urlOk = validate({
      destination: needsUrl && !f.destination.trim() && 'Enter the website address',
    });
    return contentOk && urlOk;
  }
  return validate({
    destination: f.linkMode === 'new' && !f.destination.trim() && 'Enter the website address',
    link: f.linkMode === 'existing' && f.linkId == null && 'Choose a link',
  });
}

function next() {
  if (validateDetails()) step.value = 2;
}

async function submit() {
  error.value = '';
  if (step.value === 1 && !validateDetails()) return;
  try {
    await create.mutateAsync(toQrIn(form.value, normalizeDestination));
    notify({ type: 'positive', message: 'QR code created' });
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
