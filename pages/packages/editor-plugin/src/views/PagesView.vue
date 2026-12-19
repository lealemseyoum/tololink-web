<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { getCatalog, migrate } from "@tololink-pages/core";
import { Ellipsis, Eye, Info, Link as LinkIcon, Loader2, Palette, Pencil, PencilLine, Plus, QrCode, CloudOff, Search, Trash2, TrendingUp, ArrowUpCircle } from "@lucide/vue";
import { computed, onMounted, ref, shallowRef } from "vue";
import PageThumbnail from "../components/PageThumbnail.vue";
import PagesEmptyState from "../components/PagesEmptyState.vue";
import PublishBadge from "../components/PublishBadge.vue";
import QrDialog from "../components/QrDialog.vue";
import RenameDialog from "../components/RenameDialog.vue";
import { usePages } from "../config";
import type { PagesContext, PageSummary } from "../contract";
import { errorMessage, useNotify } from "../notify";
import { atLimit, usageLabel } from "../usage";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Input } from "../ui/input";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../ui/alert-dialog";

/** The workspace's pages, from the host: search, publish state, the plan's page limit. */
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
const qrPage = ref<PageSummary | null>(null);
const qrOpen = ref(false);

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

function showQr(page: PageSummary): void {
  qrPage.value = page;
  qrOpen.value = true;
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

/** The page waiting for the user to confirm its deletion. */
const deleting = ref<PageSummary | null>(null);
// Separate from `deleting`: the dialog closes itself when its action is clicked, before
// our handler runs, so closing must not forget which page was being confirmed.
const deleteOpen = ref(false);

function remove(page: PageSummary): void {
  deleting.value = page;
  deleteOpen.value = true;
}

async function confirmRemove(): Promise<void> {
  const page = deleting.value;
  deleting.value = null;
  if (!page) return;
  try {
    await host.remove(page.id);
    pages.value = (pages.value ?? []).filter((p) => p.id !== page.id);
    if (context.value) context.value = { ...context.value, used: Math.max(0, context.value.used - 1) };
  } catch (err) {
    notify(`Couldn't delete the page: ${errorMessage(err)}`, "negative");
  }
}
</script>

<template>
  <div class="tlp-root pages-list p-4">
    <div class="mb-4 flex flex-wrap items-center gap-2">
      <h1 class="pages-list__title flex-1">Pages</h1>
      <span v-if="usageLabel(context)" class="usage mr-4" :class="{ 'usage--full': full }">{{ usageLabel(context) }}</span>
      <Button v-if="canEdit && !full" as-child>
        <router-link :to="{ name: names.templates }"><Plus />Create page</router-link>
      </Button>
      <Button v-else-if="canEdit && full" :disabled="!host.upgrade" @click="upgrade"><ArrowUpCircle />Upgrade for more pages</Button>
    </div>

    <div v-if="loadError" class="ed-card p-6 text-center" role="alert">
      <p class="mb-4">Your pages couldn't be loaded: {{ loadError }}</p>
      <Button variant="outline" @click="load">Try again</Button>
    </div>

    <div v-else-if="!pages" class="flex items-center justify-center p-10" role="status" aria-label="Loading your pages"><Loader2 class="size-10 animate-spin text-primary" /></div>

    <PagesEmptyState v-else-if="!pages.length" :can-edit="canEdit" :can-create="canEdit && !full" />

    <template v-else>
      <Alert v-if="full && canEdit" class="limit mb-4 flex items-center justify-between">
        <span>You've used all {{ context?.limit }} pages on your plan. Delete a page or upgrade to create more.</span>
        <Button v-if="host.upgrade" variant="ghost" class="text-primary" @click="upgrade">Upgrade</Button>
      </Alert>
      <div class="search relative mb-4">
        <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input v-model="search" type="search" placeholder="Search pages" aria-label="Search pages" class="pl-9" />
      </div>
      <ul class="page-cards">
        <li v-for="p in shown" :key="p.id" class="ed-card page-card">
          <router-link :to="{ name: names.edit, params: { pageId: p.id, tab: 'build' } }" class="page-card__thumb" tabindex="-1" aria-hidden="true">
            <PageThumbnail v-if="preview(p.document)" :doc="preview(p.document)!" :assets="p.assets ?? {}" :scale="0.24" :height="150" />
          </router-link>
          <div class="page-card__body">
            <router-link :to="{ name: names.edit, params: { pageId: p.id, tab: 'build' } }" class="page-card__title ed-focus">{{ p.title }}</router-link>
            <div class="ed-muted mt-1 truncate text-xs">
              <a v-if="p.state !== 'draft'" :href="p.url" target="_blank" rel="noopener" class="page-card__url">{{ p.url }}</a>
              <span v-else>{{ p.url }}</span>
            </div>
            <div class="ed-muted text-xs">{{ typeName(p.page_type) }}<template v-if="p.updated_at"> · edited {{ edited(p.updated_at) }}</template><template v-if="typeof p.views === 'number'"> · <span class="page-card__views">{{ viewsLabel(p.views) }}</span></template></div>
            <div class="mt-2"><PublishBadge :state="p.state" /></div>
          </div>
          <div class="page-card__actions">
            <Button variant="ghost" size="icon" :aria-label="`${canEdit ? 'Edit' : 'Open'} ${p.title}`" as-child>
              <router-link :to="{ name: names.edit, params: { pageId: p.id, tab: 'build' } }"><component :is="canEdit ? Pencil : Eye" /></router-link>
            </Button>
            <Button v-if="canEdit" variant="ghost" size="icon" :aria-label="`Design ${p.title}`" as-child>
              <router-link :to="{ name: names.edit, params: { pageId: p.id, tab: 'design' } }"><Palette /></router-link>
            </Button>
            <Button v-if="host.qrCode && p.state !== 'draft'" variant="ghost" size="icon" :aria-label="`QR code for ${p.title}`" @click="showQr(p)"><QrCode /></Button>
            <DropdownMenu>
              <DropdownMenuTrigger as-child>
                <Button variant="ghost" size="icon" :aria-label="`More actions for ${p.title}`"><Ellipsis /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" class="tlp-root min-w-[200px]">
                <DropdownMenuItem v-if="host.analyticsRoute" as-child>
                  <router-link :to="host.analyticsRoute(p.id)"><TrendingUp />Analytics</router-link>
                </DropdownMenuItem>
                <DropdownMenuItem v-if="p.state !== 'draft'" @select="copyLink(p)"><LinkIcon />Copy link</DropdownMenuItem>
                <DropdownMenuItem v-if="host.qrCode && p.state !== 'draft'" @select="showQr(p)"><QrCode />QR code</DropdownMenuItem>
                <template v-if="canEdit">
                  <DropdownMenuItem @select="rename(p)"><PencilLine />Rename</DropdownMenuItem>
                  <DropdownMenuItem v-if="p.state !== 'draft'" @select="unpublish(p)"><CloudOff />Unpublish</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" @select="remove(p)"><Trash2 />Delete page</DropdownMenuItem>
                </template>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </li>
      </ul>
      <p v-if="!shown.length" class="ed-muted">No pages match "{{ search }}".</p>
      <p v-else class="ed-muted mt-6 text-center text-xs">That's all your pages.</p>
    </template>

    <QrDialog v-model="qrOpen" :page="qrPage" />
    <RenameDialog v-model="renameOpen" :page="renaming" :base-url="context?.base_url ?? ''" @saved="replace" />

    <AlertDialog v-model:open="deleteOpen">
      <AlertDialogContent class="tlp-root">
        <AlertDialogHeader>
          <AlertDialogTitle>Delete this page?</AlertDialogTitle>
          <AlertDialogDescription v-if="deleting">"{{ deleting.title }}" will be deleted{{ deleting.state === "draft" ? "" : " and taken offline" }}. This can't be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction class="bg-destructive text-white hover:bg-destructive/90" @click="confirmRemove">Delete page</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>
</template>

<style scoped>
.pages-list { color: var(--ed-text); }
/* Same header as Links, QR Codes and Campaigns (the dashboard's PageHeader): 24px, medium weight. */
.pages-list__title { margin: 0; font-size: 1.5rem; line-height: 2rem; font-weight: 500; }
.search { max-width: 360px; }
.usage { font-size: 0.875rem; color: var(--ed-muted); white-space: nowrap; }
.usage--full { color: var(--destructive, #c10015); font-weight: 600; }
.limit { background: var(--ed-primary-soft); }
.page-cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.page-card { display: flex; align-items: center; gap: 16px; padding: 12px 16px; }
.page-card__thumb { flex: none; border: 1px solid var(--ed-border); border-radius: 14px; overflow: hidden; }
.page-card__body { flex: 1; min-width: 0; }
.page-card__title { font-size: 1.15rem; font-weight: 700; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.page-card__title:hover { text-decoration: underline; }
.page-card__url { color: inherit; }
.page-card__actions { display: flex; gap: 4px; flex: none; }
@media (max-width: 639px) {
  .page-card { flex-wrap: wrap; }
  .page-card__thumb { display: none; }
}
</style>
