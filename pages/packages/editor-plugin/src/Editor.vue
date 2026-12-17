<script setup lang="ts">
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { migrate, PREVIEW_WIDTHS } from "@tololink-pages/core";
import { ArrowLeft, CircleAlert, Eye, Plus, GripVertical, Loader2, Monitor, Redo2, Smartphone, Tablet, Undo2, X } from "@lucide/vue";
import { useMediaQuery } from "@vueuse/core";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import { useRouter } from "vue-router";
import { createAutosave } from "./autosave";
import { Alert } from "./ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "./ui/alert-dialog";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "./ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import AddBlockDialog from "./components/AddBlockDialog.vue";
import BlockCard from "./components/BlockCard.vue";
import DesignPanel from "./components/DesignPanel.vue";
import PagePreview from "./components/PagePreview.vue";
import PublishBadge from "./components/PublishBadge.vue";
import SaveStatus from "./components/SaveStatus.vue";
import SettingsPanel from "./components/SettingsPanel.vue";
import { usePages } from "./config";
import type { EditorHost, EditorSession } from "./contract";
import { errorMessage, useNotify } from "./notify";
import type { EditorTab } from "./routes";
import { publishState } from "./state";
import { createEditorStore, type EditorStore } from "./store";

/**
 * The page editor: Build (blocks), Design (the whole page's look) and Settings (search and
 * sharing) tabs on the left, each its own route; a live preview on the right. Talks to the
 * page's storage only through `host`.
 */
const props = withDefaults(
  defineProps<{
    host: EditorHost;
    tab: EditorTab;
    /** View only: nothing is saved or published (members without edit rights). */
    readOnly?: boolean;
    /** Refuse larger images before uploading them (the host's limit). */
    uploadMaxBytes?: number | null;
  }>(),
  { readOnly: false, uploadMaxBytes: null },
);
const wide = useMediaQuery("(min-width: 600px)");
const router = useRouter();
const { names } = usePages();
const notify = useNotify();

const store = shallowRef<EditorStore | null>(null);
const session = ref<EditorSession | null>(null);
const assets = ref<Record<string, string>>({});
const loadError = ref<string | null>(null);
const publishing = ref(false);
const adding = ref(false);
const sampleOpen = ref(false);
const previewOpen = ref(false);
const announcement = ref("");
/** JSON of the last published document; null: never published; undefined: the host doesn't say. */
const publishedJson = ref<string | null | undefined>(undefined);

const sizes = [
  { value: PREVIEW_WIDTHS.phone, icon: Smartphone, label: "Phone" },
  { value: PREVIEW_WIDTHS.tablet, icon: Tablet, label: "Tablet" },
  { value: PREVIEW_WIDTHS.desktop, icon: Monitor, label: "Desktop" },
];
const width = ref<number>(PREVIEW_WIDTHS.phone);

// The preview column's size, so a wide preview can be scaled to fit it.
const frame = ref<HTMLElement | null>(null);
const frameWidth = ref(0);
const frameHeight = ref(600);
let frameObserver: ResizeObserver | null = null;
watch(frame, (el) => {
  frameObserver?.disconnect();
  if (!el) return;
  frameObserver = new ResizeObserver(([entry]) => {
    frameWidth.value = entry!.contentRect.width;
    frameHeight.value = entry!.contentRect.height;
  });
  frameObserver.observe(el);
});
/** The preview's own width plus its frame (the phone outline is 10 px each side). */
const outerWidth = computed(() => width.value + (width.value === PREVIEW_WIDTHS.phone ? 20 : 2));
const scale = computed(() => (frameWidth.value > 0 ? Math.min(1, frameWidth.value / outerWidth.value) : 1));

const autosave = createAutosave<PageDocument>((doc) => (props.readOnly ? Promise.resolve() : props.host.save(doc)), {
  onSaved: (doc) => store.value?.markSaved(doc),
});

async function load(): Promise<void> {
  loadError.value = null;
  try {
    const s = await props.host.load();
    const next = createEditorStore(migrate(s.document) as unknown as PageDocument);
    session.value = s;
    assets.value = { ...s.assets };
    publishedJson.value = s.published_document === undefined ? undefined : s.published_document === null ? null : JSON.stringify(migrate(s.published_document));
    store.value = next;
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : String(err);
  }
}

const upload = computed(() =>
  props.host.upload && !props.readOnly
    ? async (file: File) => {
        if (props.uploadMaxBytes && file.size > props.uploadMaxBytes) {
          throw new Error(`Images can be up to ${formatBytes(props.uploadMaxBytes)}; this one is ${formatBytes(file.size)}.`);
        }
        const result = await props.host.upload!(file);
        assets.value = { ...assets.value, [result.asset_id]: result.url };
        return result;
      }
    : null,
);

const context = computed<RenderContext>(() => ({
  url: session.value?.page_url ?? "https://example.com/p/preview",
  links: {},
  assets: assets.value,
  beaconUrl: null,
  branding: session.value?.branding ?? false,
}));

const state = computed(() => {
  if (publishedJson.value === undefined || !store.value) return null;
  return publishState(store.value.doc.value, publishedJson.value === null ? null : JSON.parse(publishedJson.value));
});
/** Blocks visitors would see that still hold a template's placeholder text, links or images. */
const sampleBlocks = computed(() => store.value?.doc.value.blocks.filter((b) => b.sample && b.visible) ?? []);
const publishLabel = computed(() => (state.value === "changed" ? "Publish changes" : state.value === "published" ? "Published" : "Publish"));

watch(
  () => store.value?.doc.value,
  (doc, previous) => {
    const s = store.value;
    if (!doc || !s) return;
    props.host.onChange?.(doc, { valid: s.validation.value.ok, errors: s.errors.value, dirty: s.dirty.value });
    if (previous && s.dirty.value) autosave.schedule(doc);
  },
);

function goTab(tab: EditorTab): void {
  if (tab !== props.tab) void router.replace({ params: { tab } });
}

/** Opens a block's card in the Build tab and brings it into view. */
async function openBlock(id: string): Promise<void> {
  const s = store.value;
  if (!s) return;
  s.selectedId.value = id;
  previewOpen.value = false;
  goTab("build");
  await nextTick();
  await nextTick();
  document.querySelector(`[data-block-card="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function formatBytes(n: number): string {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(n % 1_000_000 ? 1 : 0)} MB` : `${Math.ceil(n / 1000)} KB`;
}

/** The Publish button: checks the page, and asks first if it still has sample content. */
function publish(): void {
  const s = store.value;
  if (!s || publishing.value || props.readOnly) return;
  if (!s.validation.value.ok) {
    showFirstError();
    notify(`Fix ${s.errors.value.length} problem${s.errors.value.length === 1 ? "" : "s"} before publishing.`, "warning");
    return;
  }
  if (sampleBlocks.value.length) sampleOpen.value = true;
  else void doPublish();
}

/** Closes the sample-content question and opens the first block that still has some. */
function reviewSample(): void {
  const first = sampleBlocks.value[0];
  if (first) void openBlock(first.id);
}

async function doPublish(): Promise<void> {
  const s = store.value;
  if (!s || publishing.value || props.readOnly) return;
  publishing.value = true;
  try {
    await autosave.flush();
    const doc = s.doc.value;
    const { url } = await props.host.publish(doc);
    s.markSaved(doc);
    if (publishedJson.value !== undefined) publishedJson.value = JSON.stringify(doc);
    if (session.value && url) session.value = { ...session.value, page_url: url };
    // Done with this page: back to the list, where the toast links to the live page.
    notify("Your page is live", "positive", url ?? undefined, url ?? undefined);
    void router.push({ name: names.list });
  } catch (err) {
    notify(`Couldn't publish: ${errorMessage(err)}`, "negative");
  } finally {
    publishing.value = false;
  }
}

/** Opens the first block with a problem, or the tab with a page-level one. */
function showFirstError(): void {
  const s = store.value;
  const first = s?.errors.value[0];
  if (!s || !first) return;
  if (first.block_id) void openBlock(first.block_id);
  else if (first.path[0] === "seo") goTab("settings");
  else if (["theme", "layout"].includes(String(first.path[0]))) goTab("design");
}

function announce(text: string): void {
  announcement.value = "";
  requestAnimationFrame(() => (announcement.value = text));
}

function onKey(event: KeyboardEvent): void {
  const s = store.value;
  if (!s) return;
  const target = event.target as Element | null;
  const inField = target?.closest("input, textarea, select, [contenteditable]");
  const mod = event.ctrlKey || event.metaKey;
  if (mod && event.key.toLowerCase() === "s") {
    event.preventDefault();
    void autosave.flush();
  } else if (mod && !inField && (event.key.toLowerCase() === "z" || event.key.toLowerCase() === "y")) {
    event.preventDefault();
    if (event.key.toLowerCase() === "y" || event.shiftKey) s.redo();
    else s.undo();
  } else if (event.altKey && !inField && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
    // Move the open block, the keyboard alternative to dragging.
    const index = s.doc.value.blocks.findIndex((b) => b.id === s.selectedId.value);
    if (index < 0) return;
    event.preventDefault();
    const to = index + (event.key === "ArrowUp" ? -1 : 1);
    if (to < 0 || to >= s.doc.value.blocks.length) return;
    s.moveBlock(index, to);
    announce(`Moved to position ${to + 1} of ${s.doc.value.blocks.length}`);
  }
}

function onBeforeUnload(event: BeforeUnloadEvent): void {
  if (autosave.state.value !== "saved") {
    void autosave.flush();
    event.preventDefault();
  }
}

// VueDraggable wants a list it may reorder; the store applies the move as one undoable edit.
const blocks = computed(() => (store.value ? [...store.value.doc.value.blocks] : []));
function onDrag(event: { oldIndex?: number; newIndex?: number }): void {
  if (event.oldIndex !== undefined && event.newIndex !== undefined) store.value?.moveBlock(event.oldIndex, event.newIndex);
}
const pageErrors = computed(() => store.value?.errors.value.filter((e) => !e.block_id) ?? []);

onMounted(() => {
  void load();
  window.addEventListener("keydown", onKey);
  window.addEventListener("beforeunload", onBeforeUnload);
});
onBeforeUnmount(() => {
  void autosave.flush();
  autosave.dispose();
  window.removeEventListener("keydown", onKey);
  window.removeEventListener("beforeunload", onBeforeUnload);
  frameObserver?.disconnect();
});

defineExpose({ reload: load });
</script>

<template>
  <div v-if="loadError" class="tlp-root fixed inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center" role="alert">
    <CircleAlert class="size-12 text-destructive" />
    <div class="text-xl font-medium">This page couldn't be opened.</div>
    <div class="ed-muted">{{ loadError }}</div>
    <div class="flex gap-2">
      <Button variant="outline" @click="load">Try again</Button>
      <Button variant="ghost" as-child><router-link :to="{ name: names.list }">All pages</router-link></Button>
    </div>
  </div>
  <div v-else-if="!store" class="tlp-root fixed inset-0 flex items-center justify-center" role="status" aria-label="Loading the page">
    <Loader2 class="size-12 animate-spin text-primary" />
  </div>
  <div v-else class="tlp-root tlp-editor">
    <header class="tlp-editor__header sticky top-0 z-30 border-b">
      <div class="editor-bar flex items-center">
        <Button variant="ghost" size="icon" aria-label="All pages" as-child>
          <router-link :to="{ name: names.list }"><ArrowLeft /></router-link>
        </Button>
        <div class="editor-bar__title">
          <span class="truncate font-bold">{{ store.doc.value.seo.title || "Untitled page" }}</span>
          <PublishBadge v-if="state" :state="state" class="max-sm:hidden!" />
          <a v-if="session?.page_url" :href="session.page_url" target="_blank" rel="noopener" class="truncate text-xs max-lg:hidden">{{ session.page_url }}</a>
        </div>
        <div class="flex-1" />
        <SaveStatus :state="autosave.state.value" :error="autosave.error.value" :saved-at="autosave.lastSavedAt.value" @retry="autosave.retry()" />
        <Button variant="ghost" size="icon" aria-label="Undo (Ctrl+Z)" :disabled="!store.canUndo.value" @click="store.undo()"><Undo2 /></Button>
        <Button variant="ghost" size="icon" aria-label="Redo (Ctrl+Shift+Z)" :disabled="!store.canRedo.value" @click="store.redo()"><Redo2 /></Button>
        <Button
          v-if="store.errors.value.length"
          variant="ghost"
          class="text-destructive hover:text-destructive"
          :aria-label="`${store.errors.value.length} problems to fix; show the first`"
          @click="showFirstError"
        >
          <CircleAlert />{{ wide ? `${store.errors.value.length} to fix` : String(store.errors.value.length) }}
        </Button>
        <span v-if="readOnly" class="view-only">View only</span>
        <Button
          v-else
          :class="state === 'published' ? 'bg-muted text-foreground hover:bg-muted/80' : 'bg-emerald-600 text-white hover:bg-emerald-700'"
          :disabled="publishing"
          @click="publish"
        >
          <Loader2 v-if="publishing" class="animate-spin" />{{ publishLabel }}
        </Button>
      </div>
    </header>

    <main class="editor">
      <div class="editor__main">
        <Tabs :model-value="tab" @update:model-value="(v) => goTab(v as EditorTab)">
          <TabsList class="editor__tabs">
            <TabsTrigger value="build">Build</TabsTrigger>
            <TabsTrigger value="design">Design</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
          </TabsList>
        </Tabs>

        <section v-if="tab === 'build'" aria-label="Blocks" class="mt-4">
          <div class="mb-4 flex items-center">
            <Button class="px-4" @click="adding = true"><Plus />Add</Button>
            <div class="flex-1" />
            <span class="ed-muted inline-flex items-center gap-1 text-xs max-sm:hidden">Drag <GripVertical class="size-4" /> or press Alt+↑ / Alt+↓ to reorder</span>
          </div>
          <Alert v-for="(e, i) in pageErrors" :key="i" variant="destructive" class="mb-2" role="alert">{{ e.message }}</Alert>
          <div v-if="!blocks.length" class="ed-card ed-muted p-6 text-center">This page has no blocks yet. Use <b>Add</b> to start.</div>
          <VueDraggable v-else :model-value="blocks" handle=".block-card__handle" :animation="150" class="block-cards" @update="onDrag">
            <BlockCard v-for="(block, i) in blocks" :key="block.id" :store="store" :block="block" :index="i" :count="blocks.length" :assets="assets" :upload="upload" />
          </VueDraggable>
        </section>
        <DesignPanel v-else-if="tab === 'design'" :store="store" :assets="assets" :upload="upload" class="mt-4" />
        <SettingsPanel v-else :store="store" :assets="assets" :upload="upload" class="mt-4" />
      </div>

      <aside class="editor__preview max-lg:hidden!" aria-label="Preview">
        <div class="editor__preview-bar">
          <span class="draft-label">Draft preview</span>
          <ToggleGroup type="single" variant="outline" size="sm" :model-value="String(width)" @update:model-value="(v) => v && (width = Number(v))">
            <ToggleGroupItem v-for="s in sizes" :key="s.value" :value="String(s.value)" :aria-label="`${s.label} preview`"><component :is="s.icon" /></ToggleGroupItem>
          </ToggleGroup>
        </div>
        <div ref="frame" class="editor__frame" :class="{ 'editor__frame--phone': width === PREVIEW_WIDTHS.phone }">
          <!-- The page renders at the chosen width and is scaled down to fit, so tablet and desktop
               show their real layout without squeezing the blocks column. -->
          <div class="editor__scaled" :style="{ width: `${outerWidth * scale}px`, height: `${frameHeight}px` }">
            <div :style="{ width: `${outerWidth}px`, height: `${frameHeight / scale}px`, transform: `scale(${scale})`, transformOrigin: 'top left' }">
              <PagePreview :doc="store.doc.value" :context="context" :width="width" :selected-id="store.selectedId.value" @select="openBlock" />
            </div>
          </div>
        </div>
        <div class="ed-muted mt-2 text-center text-xs">
          <span v-if="scale < 1">{{ sizes.find((s) => s.value === width)?.label }} ({{ width }} px) shown at {{ Math.round(scale * 100) }}%. </span>Hidden blocks aren't shown. Click a block to edit it.
        </div>
      </aside>
    </main>

    <!-- Hidden while a block is open, so it never covers that card's "Done" button. -->
    <Button v-if="!(tab === 'build' && store.selectedId.value)" class="fixed right-4 bottom-4 z-30 h-12 rounded-full px-5 shadow-lg lg:hidden" @click="previewOpen = true"><Eye />Preview</Button>

    <Dialog v-model:open="previewOpen">
      <DialogContent class="tlp-root preview-dialog flex h-dvh max-w-none flex-col gap-0 rounded-none p-0 sm:max-w-none" :show-close-button="false">
        <DialogHeader class="preview-dialog__bar flex-row items-center justify-between border-b p-2 pl-4">
          <DialogTitle class="text-base">Draft preview</DialogTitle>
          <Button variant="ghost" @click="previewOpen = false"><X />Close preview</Button>
        </DialogHeader>
        <div class="flex min-h-0 flex-1 justify-center p-2">
          <PagePreview :doc="store.doc.value" :context="context" :width="PREVIEW_WIDTHS.phone" :selected-id="null" @select="openBlock" />
        </div>
      </DialogContent>
    </Dialog>

    <AddBlockDialog v-model="adding" :store="store" @added="openBlock" />

    <AlertDialog v-model:open="sampleOpen">
      <AlertDialogContent class="tlp-root">
        <AlertDialogHeader>
          <AlertDialogTitle>Publish with sample content?</AlertDialogTitle>
          <AlertDialogDescription>
            {{ sampleBlocks.length === 1 ? "1 block still has" : `${sampleBlocks.length} blocks still have` }} the template's sample text, links or images. Visitors will see
            {{ sampleBlocks.length === 1 ? "it" : "them" }} as it is.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel @click="reviewSample">Review sample content</AlertDialogCancel>
          <AlertDialogAction @click="doPublish">Publish anyway</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <div class="sr-only" aria-live="polite">{{ announcement }}</div>
  </div>
</template>

<style scoped>
.tlp-editor { background: var(--ed-canvas); color: var(--ed-text); min-height: 100vh; }
.tlp-editor__header { background: var(--ed-card); color: var(--ed-text); }
.editor-bar { gap: 6px; min-height: 60px; padding: 0 12px; }
.view-only { padding: 4px 10px; border-radius: 999px; background: var(--ed-primary-soft); font-size: 0.8rem; font-weight: 600; }
.preview-dialog { background: var(--ed-canvas); }
.preview-dialog__bar { background: var(--ed-card); }
.editor-bar__title { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 0 1 auto; }
/* Blocks column: 380 to 600 px; the preview takes the rest and scales a wide page to fit. */
.editor { display: grid; grid-template-columns: minmax(380px, 600px) minmax(400px, 1fr); gap: 32px; max-width: 1600px; margin: 0 auto; padding: 16px clamp(12px, 3vw, 32px) 96px; align-items: start; }
.editor__main { min-width: 0; width: 100%; }
.editor__tabs { width: 100%; justify-content: flex-start; }
.block-cards { display: flex; flex-direction: column; gap: 12px; }
.editor__preview { position: sticky; top: 76px; display: flex; flex-direction: column; align-items: center; min-width: 0; }
.editor__preview-bar { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; margin-bottom: 8px; }
.draft-label { padding: 2px 10px; border-radius: 999px; background: #fdf0c4; color: #6b4b00; font-size: 0.75rem; font-weight: 600; }
.editor__frame { height: calc(100vh - 170px); width: 100%; display: flex; justify-content: center; overflow: hidden; }
.editor__scaled { flex: none; }
.editor__scaled :deep(.page-preview) { height: 100%; }
.editor__frame--phone :deep(.page-preview) { border: 10px solid var(--ed-phone-frame); border-radius: 34px; box-shadow: 0 12px 40px rgba(20, 30, 60, 0.18); }
@media (max-width: 1023px) {
  .editor { grid-template-columns: minmax(0, 1fr); }
}
</style>
