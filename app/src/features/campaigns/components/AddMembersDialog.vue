<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card style="width: 520px; max-width: 95vw" :data-test="`add-${kind}`">
      <q-card-section class="row items-center">
        <div class="text-h6">{{ TITLES[kind] }}</div>
        <q-space />
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>

      <q-card-section class="q-gutter-md">
        <LinkPicker v-if="kind === 'link'" v-model="linkId" picker-label="Short link" />
        <q-select
          v-else
          v-model="chosen"
          :options="options"
          option-value="id"
          :option-label="(o: Option) => o.label"
          emit-value
          map-options
          multiple
          use-chips
          outlined
          :label="kind === 'qr' ? 'QR codes' : 'Pages'"
          :loading="loading"
          data-test="members-select"
        >
          <template #option="scope">
            <q-item v-bind="scope.itemProps">
              <q-item-section>
                <q-item-label>{{ scope.opt.label }}</q-item-label>
                <q-item-label caption>{{ scope.opt.caption }}</q-item-label>
              </q-item-section>
            </q-item>
          </template>
          <template #no-option>
            <q-item
              ><q-item-section class="text-grey">{{ EMPTY[kind] }}</q-item-section></q-item
            >
          </template>
        </q-select>
        <div class="text-caption text-grey-7">{{ HINTS[kind] }}</div>
        <q-banner v-if="error" class="bg-red-1 text-negative" rounded>{{ error }}</q-banner>
      </q-card-section>

      <q-card-actions align="right" class="q-pa-md">
        <q-btn v-close-popup flat label="Cancel" no-caps />
        <q-btn
          color="primary"
          unelevated
          no-caps
          label="Add"
          :disable="kind === 'link' ? linkId == null : !chosen.length"
          :loading="busy"
          data-test="add-members-save"
          @click="add"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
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
