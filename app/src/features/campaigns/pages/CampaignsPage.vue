<template>
  <div class="p-4">
    <PageHeader
      title="Campaigns"
      subtitle="Group links, QR codes and pages, and see how they do together."
    >
      <template #actions>
        <Button v-if="can('editor')" data-test="create-campaign" @click="openCreate()">
          <Plus /> Create campaign
        </Button>
      </template>
    </PageHeader>

    <Alert v-if="campaigns.isError.value" variant="destructive">
      <AlertDescription>{{ errorMessage(campaigns.error.value) }}</AlertDescription>
    </Alert>

    <EmptyLanding
      v-else-if="firstRun"
      :title="can('editor') ? 'See how everything you share performs together' : 'No campaigns yet'"
      :lead="landingLead"
      cards-title="Start with an idea"
      :cards="can('editor') ? landingCards : []"
    >
      <template #action>
        <Button v-if="can('editor')" size="lg" data-test="empty-create" @click="openCreate()">
          Create your first campaign <ArrowRight />
        </Button>
      </template>
      <template #art><CampaignArt /></template>
    </EmptyLanding>

    <Card v-else class="gap-0 divide-y py-0 shadow-none">
      <template v-if="campaigns.isLoading.value">
        <div v-for="n in 3" :key="n" class="grid gap-2 p-4">
          <Skeleton class="h-4 w-full" /><Skeleton class="h-4 w-2/5" />
        </div>
      </template>
      <div
        v-for="c in items"
        :key="c.id"
        role="link"
        tabindex="0"
        class="hover:bg-accent/50 flex cursor-pointer items-center gap-4 p-4"
        data-test="campaign-row"
        @click="open(c)"
        @keydown.enter="open(c)"
      >
        <div class="min-w-0 flex-1">
          <div class="text-base font-medium" data-test="campaign-row-name">{{ c.name }}</div>
          <div class="text-muted-foreground text-xs">{{ dateRange(c) }}</div>
          <div v-if="c.description" class="text-muted-foreground truncate text-xs">
            {{ c.description }}
          </div>
        </div>
        <div class="flex items-center gap-2">
          <Badge :class="STATUS_CLASSES[campaignStatus(c, today)]" data-test="campaign-status">
            {{ STATUS_LABELS[campaignStatus(c, today)] }}
          </Badge>
          <Badge variant="secondary" class="gap-1" data-test="campaign-links">
            <LinkIcon class="size-3" />{{ plural(c.link_count, 'link') }}
          </Badge>
          <Badge variant="secondary" class="gap-1" data-test="campaign-pages">
            <Globe class="size-3" />{{ plural(c.page_count, 'page') }}
          </Badge>
          <DropdownMenu v-if="can('editor')">
            <DropdownMenuTrigger as-child>
              <Button variant="ghost" size="icon" aria-label="More actions" @click.stop>
                <MoreVertical />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" class="min-w-40" @click.stop>
              <DropdownMenuItem data-test="edit-campaign" @select="openEdit(c)">
                <Pencil /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                data-test="delete-campaign"
                @select="confirmDelete(c)"
              >
                <Trash2 /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </Card>

    <CampaignFormDialog
      v-model="dialogOpen"
      :campaign="editing"
      :preset="preset"
      @saved="onSaved"
    />
  </div>
</template>

<script setup lang="ts">
import {
  ArrowRight,
  Globe,
  Link as LinkIcon,
  MoreVertical,
  Pencil,
  Plus,
  Trash2,
} from '@lucide/vue';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { confirmDialog, notify } from '@/lib/dialogs';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { errorMessage } from '@/api/errors';
import type { Campaign } from '@/api/types';
import { useCurrentWorkspace } from '@/features/workspaces/queries';

import CampaignArt from '@/shared/components/CampaignArt.vue';
import EmptyLanding, { type EmptyCard } from '@/shared/components/EmptyLanding.vue';
import PageHeader from '@/shared/components/PageHeader.vue';

import CampaignFormDialog from '../components/CampaignFormDialog.vue';
import { CAMPAIGN_PRESETS, presetByKey, type CampaignPreset } from '../presets';
import { campaignStatus, dateRange, localToday, STATUS_LABELS } from '../form';
import { STATUS_CLASSES, plural } from '../display';
import { useCampaignMutations, useCampaigns } from '../queries';

const router = useRouter();
const { can } = useCurrentWorkspace();
const campaigns = useCampaigns();
const mutations = useCampaignMutations();
const items = computed(() => campaigns.data.value ?? []);
const today = localToday();
const firstRun = computed(() => !campaigns.isLoading.value && !items.value.length);
const landingLead = computed(() =>
  can('editor')
    ? 'A campaign groups the links, QR codes and pages of one effort, such as a launch, a sale or an event, so you can see their results side by side.'
    : 'Your workspace has no campaigns yet. Ask an editor to create the first one.',
);
const landingCards: EmptyCard[] = CAMPAIGN_PRESETS.map((p) => ({
  key: p.key,
  title: p.title,
  text: p.text,
  icon: p.icon,
  to: { name: 'campaigns', query: { start: p.key } },
  cta: 'Start one',
}));

const dialogOpen = ref(false);
const editing = ref<Campaign | null>(null);

function open(c: Campaign) {
  void router.push({ name: 'campaign-details', params: { id: c.id } });
}

const preset = ref<CampaignPreset | null>(null);
function openCreate(from: CampaignPreset | null = null) {
  editing.value = null;
  preset.value = from;
  dialogOpen.value = true;
}

// A "start with an idea" card links here with ?start=<idea>: open the dialog filled in.
const route = useRoute();
watch(
  () => route.query.start,
  (key) => {
    const p = presetByKey(key);
    if (!p || !can('editor')) return;
    openCreate(p);
    void router.replace({ query: { ...route.query, start: undefined } });
  },
  { immediate: true },
);

function openEdit(c: Campaign) {
  editing.value = c;
  dialogOpen.value = true;
}

function onSaved(c: Campaign) {
  if (editing.value) {
    notify({ type: 'positive', message: 'Campaign saved' });
  } else {
    void router.push({ name: 'campaign-details', params: { id: c.id } });
  }
}

function confirmDelete(c: Campaign) {
  confirmDialog({
    title: 'Delete this campaign?',
    message: `"${c.name}" goes away. Its links, QR codes and pages stay and keep working, and so do their analytics.`,
    persistent: true,
    ok: { label: 'Delete', destructive: true },
  }).onOk(() => {
    mutations.remove.mutate(c.id, {
      onSuccess: () => notify({ message: 'Campaign deleted' }),
      onError: (err) => notify({ type: 'negative', message: errorMessage(err) }),
    });
  });
}
</script>
