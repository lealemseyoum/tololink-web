<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div>
        <div class="text-h5">Campaigns</div>
        <div class="text-body2 text-grey-7">
          Group links, QR codes and pages, and see how they do together.
        </div>
      </div>
      <q-space />
      <q-btn
        v-if="can('editor')"
        color="primary"
        unelevated
        no-caps
        icon="add"
        label="Create campaign"
        data-test="create-campaign"
        @click="openCreate"
      />
    </div>

    <q-banner v-if="campaigns.isError.value" class="bg-red-1 text-negative" rounded>{{
      errorMessage(campaigns.error.value)
    }}</q-banner>

    <q-card v-else flat bordered>
      <q-list separator>
        <template v-if="campaigns.isLoading.value">
          <q-item v-for="n in 3" :key="n"
            ><q-item-section
              ><q-skeleton type="text" /><q-skeleton type="text" width="40%" /></q-item-section
          ></q-item>
        </template>
        <q-item v-else-if="!items.length" class="q-pa-lg" data-test="campaigns-empty">
          <q-item-section class="text-center text-grey-7">
            <q-icon name="campaign" size="40px" class="q-mb-sm" />
            <div>{{ emptyText }}</div>
          </q-item-section>
        </q-item>
        <q-item
          v-for="c in items"
          :key="c.id"
          clickable
          data-test="campaign-row"
          :to="{ name: 'campaign-details', params: { id: c.id } }"
        >
          <q-item-section>
            <q-item-label class="text-subtitle1 text-weight-medium" data-test="campaign-row-name">{{
              c.name
            }}</q-item-label>
            <q-item-label caption>{{ dateRange(c) }}</q-item-label>
            <q-item-label v-if="c.description" caption lines="1">{{ c.description }}</q-item-label>
          </q-item-section>
          <q-item-section side class="row no-wrap items-center">
            <div class="row items-center q-gutter-sm no-wrap">
              <q-badge
                :color="STATUS_COLORS[campaignStatus(c, today)]"
                :label="STATUS_LABELS[campaignStatus(c, today)]"
                data-test="campaign-status"
              />
              <q-chip dense icon="link" data-test="campaign-links">{{
                plural(c.link_count, 'link')
              }}</q-chip>
              <q-chip dense icon="web" data-test="campaign-pages">{{
                plural(c.page_count, 'page')
              }}</q-chip>
              <q-btn
                v-if="can('editor')"
                flat
                round
                icon="more_vert"
                aria-label="More actions"
                @click.prevent.stop
              >
                <q-menu auto-close>
                  <q-list style="min-width: 160px">
                    <q-item clickable data-test="edit-campaign" @click="openEdit(c)">
                      <q-item-section avatar><q-icon name="edit" /></q-item-section>
                      <q-item-section>Edit</q-item-section>
                    </q-item>
                    <q-item
                      clickable
                      class="text-negative"
                      data-test="delete-campaign"
                      @click="confirmDelete(c)"
                    >
                      <q-item-section avatar><q-icon name="delete" /></q-item-section>
                      <q-item-section>Delete</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </q-btn>
            </div>
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>

    <CampaignFormDialog v-model="dialogOpen" :campaign="editing" @saved="onSaved" />
  </q-page>
</template>

<script setup lang="ts">
import { useQuasar } from 'quasar';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { Campaign } from '@/api/types';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import CampaignFormDialog from '../components/CampaignFormDialog.vue';
import { campaignStatus, dateRange, localToday, STATUS_LABELS } from '../form';
import { STATUS_COLORS, plural } from '../display';
import { useCampaignMutations, useCampaigns } from '../queries';

const $q = useQuasar();
const router = useRouter();
const { can } = useCurrentWorkspace();
const campaigns = useCampaigns();
const mutations = useCampaignMutations();
const items = computed(() => campaigns.data.value ?? []);
const today = localToday();
const emptyText = computed(() =>
  can('editor')
    ? 'No campaigns yet. Create one to group links, QR codes and pages.'
    : 'No campaigns yet.',
);

const dialogOpen = ref(false);
const editing = ref<Campaign | null>(null);

function openCreate() {
  editing.value = null;
  dialogOpen.value = true;
}

function openEdit(c: Campaign) {
  editing.value = c;
  dialogOpen.value = true;
}

function onSaved(c: Campaign) {
  if (editing.value) {
    $q.notify({ type: 'positive', message: 'Campaign saved' });
  } else {
    void router.push({ name: 'campaign-details', params: { id: c.id } });
  }
}

function confirmDelete(c: Campaign) {
  $q.dialog({
    title: 'Delete this campaign?',
    message: `"${c.name}" goes away. Its links, QR codes and pages stay and keep working, and so do their analytics.`,
    cancel: true,
    persistent: true,
    ok: { label: 'Delete', color: 'negative', unelevated: true, noCaps: true },
  }).onOk(() => {
    mutations.remove.mutate(c.id, {
      onSuccess: () => $q.notify({ message: 'Campaign deleted' }),
      onError: (err) => $q.notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>
