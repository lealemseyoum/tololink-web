<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { getCatalog, migrate } from "@tololink-pages/core";
import { useQuasar } from "quasar";
import { computed, onMounted, ref, shallowRef } from "vue";
import PageThumbnail from "../components/PageThumbnail.vue";
import PublishBadge from "../components/PublishBadge.vue";
import RenameDialog from "../components/RenameDialog.vue";
import { usePages } from "../config";
import type { PagesContext, PageSummary } from "../contract";
import { errorMessage, useNotify } from "../notify";
import { atLimit, usageLabel } from "../usage";

/** The workspace's pages, from the host: search, publish state, the plan's page limit. */
const $q = useQuasar();
const { host, names } = usePages();
const notify = useNotify();
const catalog = getCatalog();

// shallowRef: the documents stay plain objects (migrate() clones them, which a proxy refuses).
const pages = shallowRef<PageSummary[] | null>(null);
const context = ref<PagesContext | null>(null);
const loadError = ref("");
const search = ref("");
const renaming = ref<PageSummary | null>(null);
const renameOpen = ref(false);

const typeName = (id: string) => catalog.page_types.find((t) => t.type_id === id)?.name ?? id;
const canEdit = computed(() => context.value?.can_edit ?? false);
const full = computed(() => atLimit(context.value));

async function load(): Promise<void> {
  loadError.value = "";
  try {
    const [list, ctx] = await Promise.all([host.list(), host.getContext()]);
    pages.value = list;
    context.value = ctx;
  } catch (err) {
    loadError.value = errorMessage(err);
  }
}
onMounted(load);

const shown = computed(() => {
  const q = search.value.trim().toLowerCase();
  return (pages.value ?? []).filter((p) => !q || p.title.toLowerCase().includes(q) || p.slug.includes(q) || typeName(p.page_type).toLowerCase().includes(q));
});

/** The page as it renders, for the thumbnail; null if it can't be read. */
function preview(document: unknown): PageDocument | null {
  try {
    return migrate(document) as unknown as PageDocument;
  } catch {
    return null;
  }
}

function edited(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "";
}

const counts = new Intl.NumberFormat();
function viewsLabel(n: number): string {
  return `${counts.format(n)} ${n === 1 ? "view" : "views"}`;
}

/** A page the host sent back after a change; it keeps the view count the list showed. */
function replace(page: PageSummary): void {
  pages.value = (pages.value ?? []).map((p) => (p.id === page.id ? { ...page, views: page.views ?? p.views } : p));
}

function upgrade(): void {
  host.upgrade?.("pages.max");
}

function rename(page: PageSummary): void {
  renaming.value = page;
  renameOpen.value = true;
}

async function unpublish(page: PageSummary): Promise<void> {
  try {
    replace(await host.unpublish(page.id));
    notify("Unpublished", "positive", page.title);
  } catch (err) {
    notify(`Couldn't unpublish: ${errorMessage(err)}`, "negative");
  }
}

async function copyLink(page: PageSummary): Promise<void> {
  try {
    await navigator.clipboard.writeText(page.url);
    notify("Link copied", "positive", page.url);
  } catch {
    notify("Couldn't copy the link", "warning", page.url);
  }
}

function remove(page: PageSummary): void {
  $q.dialog({
    title: "Delete this page?",
    message: `"${page.title}" will be deleted${page.state === "draft" ? "" : " and taken offline"}. This can't be undone.`,
    class: "tlp-root",
    cancel: { flat: true, noCaps: true, label: "Cancel" },
    ok: { color: "negative", unelevated: true, noCaps: true, label: "Delete page" },
  }).onOk(async () => {
    try {
      await host.remove(page.id);
      pages.value = (pages.value ?? []).filter((p) => p.id !== page.id);
      if (context.value) context.value = { ...context.value, used: Math.max(0, context.value.used - 1) };
    } catch (err) {
      notify(`Couldn't delete the page: ${errorMessage(err)}`, "negative");
    }
  });
}
</script>

<template>
  <div class="tlp-root pages-list q-pa-md q-pa-sm-lg">
    <div class="row items-center q-mb-lg q-gutter-y-sm">
      <h1 class="ed-page-title col">Pages</h1>
      <span v-if="usageLabel(context)" class="usage q-mr-md" :class="{ 'usage--full': full }">{{ usageLabel(context) }}</span>
      <q-btn v-if="canEdit && !full" unelevated no-caps color="primary" icon="add" label="Create page" :to="{ name: names.templates }" />
      <q-btn v-else-if="canEdit && full" unelevated no-caps color="primary" icon="upgrade" label="Upgrade for more pages" :disable="!host.upgrade" @click="upgrade" />
    </div>

    <div v-if="loadError" class="ed-card q-pa-lg text-center" role="alert">
      <p class="q-mb-md">Your pages couldn't be loaded: {{ loadError }}</p>
      <q-btn outline no-caps label="Try again" @click="load" />
    </div>

    <div v-else-if="!pages" class="q-pa-xl flex flex-center" role="status" aria-label="Loading your pages"><q-spinner size="40px" color="primary" /></div>

    <div v-else-if="!pages.length" class="ed-card empty q-pa-xl text-center">
      <q-icon name="web" size="56px" color="primary" />
      <h2 class="text-h6 q-mt-md q-mb-sm">{{ canEdit ? "Create your first page" : "No pages yet" }}</h2>
      <p class="ed-muted q-mb-lg">A link-in-bio, a business card, a product catalogue or a campaign page: start from a template, then make it yours.</p>
      <q-btn v-if="canEdit && !full" unelevated no-caps color="primary" label="Create your first page" :to="{ name: names.templates }" />
    </div>

    <template v-else>
      <q-banner v-if="full && canEdit" rounded class="limit q-mb-md">
        You've used all {{ context?.limit }} pages on your plan. Delete a page or upgrade to create more.
        <template v-if="host.upgrade" #action><q-btn flat no-caps color="primary" label="Upgrade" @click="upgrade" /></template>
      </q-banner>
      <q-input v-model="search" outlined dense placeholder="Search pages" class="q-mb-md search" aria-label="Search pages" clearable>
        <template #prepend><q-icon name="search" /></template>
      </q-input>
      <ul class="page-cards">
        <li v-for="p in shown" :key="p.id" class="ed-card page-card">
          <router-link :to="{ name: names.edit, params: { pageId: p.id, tab: 'build' } }" class="page-card__thumb" tabindex="-1" aria-hidden="true">
            <PageThumbnail v-if="preview(p.document)" :doc="preview(p.document)!" :assets="p.assets ?? {}" :scale="0.24" :height="150" />
          </router-link>
          <div class="page-card__body">
            <router-link :to="{ name: names.edit, params: { pageId: p.id, tab: 'build' } }" class="page-card__title ed-focus">{{ p.title }}</router-link>
            <div class="ed-muted text-caption q-mt-xs ellipsis">
              <a v-if="p.state !== 'draft'" :href="p.url" target="_blank" rel="noopener" class="page-card__url">{{ p.url }}</a>
              <span v-else>{{ p.url }}</span>
            </div>
            <div class="ed-muted text-caption">{{ typeName(p.page_type) }}<template v-if="p.updated_at"> · edited {{ edited(p.updated_at) }}</template><template v-if="typeof p.views === 'number'"> · <span class="page-card__views">{{ viewsLabel(p.views) }}</span></template></div>
            <div class="q-mt-sm"><PublishBadge :state="p.state" /></div>
          </div>
          <div class="page-card__actions">
            <q-btn flat round dense :icon="canEdit ? 'edit' : 'visibility'" :aria-label="`${canEdit ? 'Edit' : 'Open'} ${p.title}`" :to="{ name: names.edit, params: { pageId: p.id, tab: 'build' } }" />
            <q-btn v-if="canEdit" flat round dense icon="palette" :aria-label="`Design ${p.title}`" :to="{ name: names.edit, params: { pageId: p.id, tab: 'design' } }" />
            <q-btn flat round dense icon="more_horiz" :aria-label="`More actions for ${p.title}`">
              <q-menu anchor="bottom right" self="top right" class="tlp-root">
                <q-list style="min-width: 200px">
                  <q-item v-if="host.analyticsRoute" v-close-popup clickable :to="host.analyticsRoute(p.id)">
                    <q-item-section avatar><q-icon name="insights" /></q-item-section>
                    <q-item-section>Analytics</q-item-section>
                  </q-item>
                  <q-item v-if="p.state !== 'draft'" v-close-popup clickable @click="copyLink(p)">
                    <q-item-section avatar><q-icon name="link" /></q-item-section>
                    <q-item-section>Copy link</q-item-section>
                  </q-item>
                  <template v-if="canEdit">
                    <q-item v-close-popup clickable @click="rename(p)">
                      <q-item-section avatar><q-icon name="drive_file_rename_outline" /></q-item-section>
                      <q-item-section>Rename</q-item-section>
                    </q-item>
                    <q-item v-if="p.state !== 'draft'" v-close-popup clickable @click="unpublish(p)">
                      <q-item-section avatar><q-icon name="cloud_off" /></q-item-section>
                      <q-item-section>Unpublish</q-item-section>
                    </q-item>
                    <q-item v-close-popup clickable class="text-negative" @click="remove(p)">
                      <q-item-section avatar><q-icon name="delete" /></q-item-section>
                      <q-item-section>Delete page</q-item-section>
                    </q-item>
                  </template>
                </q-list>
              </q-menu>
            </q-btn>
          </div>
        </li>
      </ul>
      <p v-if="!shown.length" class="ed-muted">No pages match "{{ search }}".</p>
      <p v-else class="text-center ed-muted text-caption q-mt-lg">That's all your pages.</p>
    </template>

    <RenameDialog v-model="renameOpen" :page="renaming" :base-url="context?.base_url ?? ''" @saved="replace" />
  </div>
</template>

<style scoped>
.pages-list { max-width: 1040px; margin: 0 auto; color: var(--ed-text); }
.search { max-width: 360px; }
.usage { font-size: 0.875rem; color: var(--ed-muted); white-space: nowrap; }
.usage--full { color: var(--q-negative, #c10015); font-weight: 600; }
.limit { background: var(--ed-primary-soft); }
.page-cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.page-card { display: flex; align-items: center; gap: 16px; padding: 12px 16px; }
.page-card__thumb { flex: none; border: 1px solid var(--ed-border); border-radius: 14px; overflow: hidden; }
.page-card__body { flex: 1; min-width: 0; }
.page-card__title { font-size: 1.15rem; font-weight: 700; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.page-card__title:hover { text-decoration: underline; }
.page-card__url { color: inherit; }
.page-card__actions { display: flex; gap: 4px; flex: none; }
.empty { max-width: 560px; margin: 48px auto; }
@media (max-width: 599px) {
  .page-card { flex-wrap: wrap; }
  .page-card__thumb { display: none; }
}
</style>
