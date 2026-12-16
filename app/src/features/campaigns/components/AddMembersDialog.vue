<template>
  <Dialog :open="modelValue" @update:open="emit('update:modelValue', $event)">
    <DialogContent class="sm:max-w-130" :data-test="`add-${kind}`">
      <DialogHeader>
        <DialogTitle>{{ TITLES[kind] }}</DialogTitle>
        <DialogDescription class="sr-only">{{ HINTS[kind] }}</DialogDescription>
      </DialogHeader>

      <div class="grid gap-4">
        <LinkPicker v-if="kind === 'link'" v-model="linkId" picker-label="Short link" />
        <FormField v-else :label="kind === 'qr' ? 'QR codes' : 'Pages'">
          <SearchableSelect
            v-model="chosen"
            multiple
            :options="comboOptions"
            :loading="loading"
            :placeholder="kind === 'qr' ? 'Choose QR codes' : 'Choose pages'"
            :empty-text="EMPTY[kind]"
            data-test="members-select"
          >
            <template #option="{ option }">
              <span class="min-w-0">
                <span class="block truncate">{{ option.label }}</span>
                <span class="text-muted-foreground block truncate text-xs">{{
                  option.searchText
                }}</span>
              </span>
            </template>
          </SearchableSelect>
        </FormField>
        <div class="text-muted-foreground text-xs">{{ HINTS[kind] }}</div>
        <Alert v-if="error" variant="destructive">
          <AlertDescription>{{ error }}</AlertDescription>
        </Alert>
      </div>

      <DialogFooter>
        <Button type="button" variant="ghost" @click="emit('update:modelValue', false)"
          >Cancel</Button
        >
        <LoadingButton
          :disabled="kind === 'link' ? linkId == null : !chosen.length"
          :loading="busy"
          data-test="add-members-save"
          @click="add"
        >
          Add
        </LoadingButton>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<script setup lang="ts">
import SearchableSelect, { type SearchableSelectOption } from '@/components/SearchableSelect.vue';
import FormField from '@/components/FormField.vue';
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

import { api, inWorkspace, unwrap } from '@/api/client';
import { errorMessage } from '@/api/errors';
import LinkPicker from '@/features/links/components/LinkPicker.vue';
import { pagesApi } from '@/features/pages/api';
import { useWorkspaceStore } from '@/features/workspaces/store';
import { displayUrl } from '@/shared/format';

import { useCampaignMutations } from '../queries';

export type MemberKind = 'link' | 'qr' | 'page';

interface Option {
  id: string;
  label: string;
  caption: string;
  linkId?: number;
}

const TITLES: Record<MemberKind, string> = {
  link: 'Add a link',
  qr: 'Add QR codes',
  page: 'Add pages',
};
const HINTS: Record<MemberKind, string> = {
  link: 'Links without a UTM campaign get the campaign name as utm_campaign. A link is in one campaign at a time.',
  qr: 'A QR code joins with its short link, so its scans and the link’s clicks both count. Only website QR codes are tracked.',
  page: 'A page is in one campaign at a time, so adding it here moves it out of any other.',
};
const EMPTY: Record<MemberKind, string> = {
  link: 'No links found',
  qr: 'No website QR codes left to add',
  page: 'No pages left to add',
};

const props = defineProps<{
  modelValue: boolean;
  kind: MemberKind;
  campaignId: string;
  /** Ids already in the campaign (QR codes: their ids; pages: their ids). */
  present: string[];
}>();
const emit = defineEmits<{ 'update:modelValue': [boolean]; added: [] }>();

const store = useWorkspaceStore();
const mutations = useCampaignMutations();
const linkId = ref<number | null>(null);
const chosen = ref<string[]>([]);
const options = ref<Option[]>([]);
const loading = ref(false);
const comboOptions = computed<SearchableSelectOption<string>[]>(() =>
  options.value.map((o) => ({ value: o.id, label: o.label, searchText: o.caption })),
);
const error = ref('');
const busy = computed(
  () => mutations.addLinks.isPending.value || mutations.addPages.isPending.value,
);

async function loadOptions(): Promise<Option[]> {
  const ws = store.currentId!;
  if (props.kind === 'qr') {
    const codes = await unwrap(
      api.GET('/api/v1/qr-codes', {
        ...inWorkspace(ws),
        params: { query: { type: 'url', limit: 200 } },
      }),
    );
    return codes
      .filter((q) => q.link_id != null)
      .map((q) => ({
        id: q.id,
        label: q.title || displayUrl(q.encoded_text),
        caption: displayUrl(q.encoded_text),
        linkId: q.link_id!,
      }));
  }
  const pages = await pagesApi(ws).list();
  return pages.map((p) => ({ id: p.id, label: p.title, caption: displayUrl(p.url) }));
}

watch(
  () => props.modelValue,
  async (open) => {
    if (!open) return;
    linkId.value = null;
    chosen.value = [];
    error.value = '';
    if (props.kind === 'link' || !store.currentId) return;
    loading.value = true;
    try {
      const present = new Set(props.present);
      options.value = (await loadOptions()).filter((o) => !present.has(o.id));
    } catch (err) {
      error.value = errorMessage(err);
    } finally {
      loading.value = false;
    }
  },
);

async function add() {
  try {
    if (props.kind === 'link' && linkId.value != null) {
      await mutations.addLinks.mutateAsync({ id: props.campaignId, linkIds: [linkId.value] });
    } else if (props.kind === 'qr') {
      const ids = options.value
        .filter((o) => chosen.value.includes(o.id))
        .map((o) => o.linkId!)
        .filter((id) => id != null);
      await mutations.addLinks.mutateAsync({ id: props.campaignId, linkIds: ids });
    } else {
      await mutations.addPages.mutateAsync({ id: props.campaignId, pageIds: chosen.value });
    }
    emit('added');
    emit('update:modelValue', false);
  } catch (err) {
    error.value = errorMessage(err);
  }
}
</script>
