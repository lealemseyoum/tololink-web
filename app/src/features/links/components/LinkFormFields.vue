<template>
  <div class="grid gap-4">
    <FormField #default="{ id, invalid }" label="Destination URL" :error="destinationError">
      <Input
        :id="id"
        v-model="model.destination"
        :placeholder="URL_PLACEHOLDER"
        autofocus
        maxlength="2048"
        :aria-invalid="invalid"
        data-test="destination"
      />
    </FormField>
    <FormField
      #default="{ id, invalid }"
      label="Custom back-half (optional)"
      :hint="editing ? 'The back-half of a link never changes.' : 'Leave empty for a random one.'"
      :error="fieldError('back_half')"
    >
      <Input
        :id="id"
        v-model="model.backHalf"
        maxlength="64"
        :disabled="editing"
        :aria-invalid="invalid"
        data-test="back-half"
      />
    </FormField>
    <FormField #default="{ id, invalid }" label="Title (optional)" :error="fieldError('title')">
      <Input
        :id="id"
        v-model="model.title"
        maxlength="255"
        :aria-invalid="invalid"
        data-test="title"
      />
    </FormField>
    <FormField #default="{ id }" label="Tags" hint="Type a tag and press Enter">
      <TagsInput :id="id" v-model="model.tags" :max="20" data-test="tags" />
    </FormField>
    <FormField
      #default="{ id, invalid }"
      label="Expires (optional)"
      :error="fieldError('expires_at')"
    >
      <div class="flex items-center gap-1">
        <Input
          :id="id"
          v-model="model.expiresAt"
          type="datetime-local"
          :aria-invalid="invalid"
          data-test="expires"
        />
        <Button
          v-if="model.expiresAt"
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Clear expiry"
          @click="model.expiresAt = ''"
        >
          <X />
        </Button>
      </div>
    </FormField>

    <Collapsible :default-open="hasAnyUtm" class="rounded-md border">
      <CollapsibleTrigger as-child>
        <button type="button" class="flex w-full items-center gap-2 p-3 text-left text-sm">
          <Tag class="size-4" />
          <span class="flex-1">
            <span class="block font-medium">UTM parameters</span>
            <span v-if="utmSummary" class="text-muted-foreground block text-xs">{{
              utmSummary
            }}</span>
          </span>
          <ChevronDown class="size-4 opacity-60" />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent class="grid gap-3 border-t p-3">
        <FormField
          v-if="templates.length"
          label="Fill from a template"
          hint="Template values fill the fields you leave empty"
        >
          <div class="flex items-center gap-1">
            <Select
              :model-value="model.utmTemplateId == null ? undefined : String(model.utmTemplateId)"
              @update:model-value="onTemplate"
            >
              <SelectTrigger class="w-full" data-test="utm-template">
                <SelectValue placeholder="Choose a template" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem v-for="t in templates" :key="t.id" :value="String(t.id)">{{
                  t.name
                }}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              v-if="model.utmTemplateId != null"
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Clear template"
              @click="model.utmTemplateId = null"
            >
              <X />
            </Button>
          </div>
        </FormField>
        <Button
          v-if="!hasAnyUtm"
          type="button"
          variant="outline"
          size="sm"
          class="justify-self-start"
          data-test="utm-sms"
          @click="fillSms"
        >
          <MessageSquare /> Fill for SMS
        </Button>
        <FormField v-for="f in UTM_FIELDS" :key="f" #default="{ id }" :label="`utm_${f}`">
          <Input :id="id" v-model="model.utm[f]" maxlength="255" :data-test="`utm-${f}`" />
        </FormField>
      </CollapsibleContent>
    </Collapsible>

    <Collapsible :default-open="hasPlatform" class="rounded-md border">
      <CollapsibleTrigger as-child>
        <button
          type="button"
          class="flex w-full items-center gap-2 p-3 text-left text-sm"
          data-test="mobile-destinations"
        >
          <Smartphone class="size-4" />
          <span class="flex-1">
            <span class="block font-medium">iPhone and Android destinations</span>
            <span class="text-muted-foreground block text-xs"
              >Send phones to your app or its store page</span
            >
          </span>
          <ChevronDown class="size-4 opacity-60" />
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent class="grid gap-3 border-t p-3">
        <FormField
          #default="{ id, invalid }"
          label="iPhone and iPad (optional)"
          :error="fieldError('ios_destination')"
        >
          <Input
            :id="id"
            v-model="model.iosDestination"
            :placeholder="IOS_PLACEHOLDER"
            maxlength="2048"
            :aria-invalid="invalid"
            data-test="ios-destination"
          />
        </FormField>
        <FormField
          #default="{ id, invalid }"
          label="Android (optional)"
          :error="fieldError('android_destination')"
        >
          <Input
            :id="id"
            v-model="model.androidDestination"
            :placeholder="ANDROID_PLACEHOLDER"
            maxlength="2048"
            :aria-invalid="invalid"
            data-test="android-destination"
          />
        </FormField>
        <p class="text-muted-foreground text-xs">
          Use a web address that your app opens (Universal Link or App Link) or its store page.
          Everyone else goes to the destination URL.
        </p>
      </CollapsibleContent>
    </Collapsible>

    <label class="flex items-center gap-3 rounded-md border p-3 text-sm">
      <span class="flex-1">
        <span class="block font-medium">Pass parameters to the destination</span>
        <span class="text-muted-foreground block text-xs">
          Add <code>?order=7</code> to the short link and the destination gets it too. Parameters
          the destination already has stay as they are.
        </span>
      </span>
      <Switch v-model="model.forwardQuery" data-test="forward-query" />
    </label>
  </div>
</template>

<script setup lang="ts">
import { ChevronDown, MessageSquare, Smartphone, Tag, X } from '@lucide/vue';
import { computed, ref } from 'vue';

import type { ApiError } from '@/api/errors';
import FormField from '@/components/FormField.vue';
import TagsInput from '@/components/TagsInput.vue';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import { UTM_FIELDS, type LinkForm } from '../form';
import { useUtmTemplates } from '../queries';

const model = defineModel<LinkForm>({ required: true });
const props = defineProps<{ editing?: boolean; apiError?: ApiError | null }>();

const templatesQuery = useUtmTemplates();
const templates = computed(() => templatesQuery.data.value ?? []);

const hasAnyUtm = computed(() => UTM_FIELDS.some((f) => model.value.utm[f]));
const utmSummary = computed(() =>
  UTM_FIELDS.filter((f) => model.value.utm[f])
    .map((f) => `${f}=${model.value.utm[f]}`)
    .join(', '),
);

/** The usual values of links in text messages; the campaign is the user's to name. */
function fillSms() {
  model.value.utm.source = 'sms';
  model.value.utm.medium = 'sms';
}
const hasPlatform = computed(
  () => !!(model.value.iosDestination || model.value.androidDestination),
);

function onTemplate(v: unknown) {
  const id = templates.value.find((t) => String(t.id) === String(v))?.id;
  model.value.utmTemplateId = id ?? null;
}

function fieldError(field: string): string | undefined {
  return props.apiError?.fieldMessage(field);
}

// Kept out of the template: vue-tsc mis-parses a `//` inside an attribute value.
const URL_PLACEHOLDER = 'https://example.com/very/long/page';
const IOS_PLACEHOLDER = 'https://apps.apple.com/app/id123456789';
const ANDROID_PLACEHOLDER = 'https://play.google.com/store/apps/details?id=com.example';
const localError = ref('');
const destinationError = computed(() => localError.value || fieldError('destination'));
/** Checks the required fields; shows the message under the field. */
function validate(): boolean {
  localError.value = model.value.destination.trim() ? '' : 'Enter the long URL';
  return !localError.value;
}
defineExpose({ validate });
</script>
