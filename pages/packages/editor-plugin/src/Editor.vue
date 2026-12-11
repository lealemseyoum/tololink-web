<script setup lang="ts">
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { migrate, PREVIEW_WIDTHS } from "@tololink-pages/core";
import { useQuasar } from "quasar";
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { VueDraggable } from "vue-draggable-plus";
import { useRouter } from "vue-router";
import { createAutosave } from "./autosave";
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
const $q = useQuasar();
const router = useRouter();
const { names } = usePages();
const notify = useNotify();

const store = shallowRef<EditorStore | null>(null);
const session = ref<EditorSession | null>(null);
const assets = ref<Record<string, string>>({});
const loadError = ref<string | null>(null);
const publishing = ref(false);
const adding = ref(false);
const previewOpen = ref(false);
const announcement = ref("");
/** JSON of the last published document; null: never published; undefined: the host doesn't say. */
const publishedJson = ref<string | null | undefined>(undefined);

const sizes = [
  { value: PREVIEW_WIDTHS.phone, icon: "smartphone", label: "Phone" },
  { value: PREVIEW_WIDTHS.tablet, icon: "tablet", label: "Tablet" },
  { value: PREVIEW_WIDTHS.desktop, icon: "desktop_windows", label: "Desktop" },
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

async function publish(): Promise<void> {
  const s = store.value;
  if (!s || publishing.value || props.readOnly) return;
  if (!s.validation.value.ok) {
    showFirstError();
    notify(`Fix ${s.errors.value.length} problem${s.errors.value.length === 1 ? "" : "s"} before publishing.`, "warning");
    return;
  }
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
  <div v-if="loadError" class="tlp-root fullscreen flex flex-center column q-gutter-md q-pa-lg text-center" role="alert">
    <q-icon name="error_outline" size="48px" color="negative" />
    <div class="text-h6">This page couldn't be opened.</div>
    <div class="ed-muted">{{ loadError }}</div>
    <div class="row q-gutter-sm">
      <q-btn outline no-caps label="Try again" @click="load" />
      <q-btn flat no-caps label="All pages" :to="{ name: names.list }" />
    </div>
  </div>
  <div v-else-if="!store" class="tlp-root fullscreen flex flex-center" role="status" aria-label="Loading the page"><q-spinner size="48px" color="primary" /></div>
  <q-layout v-else view="hHh lpR fFf" class="tlp-root tlp-editor">
    <q-header bordered class="tlp-editor__header">
      <q-toolbar class="editor-bar">
        <q-btn flat round dense icon="arrow_back" aria-label="All pages" :to="{ name: names.list }" />
        <div class="editor-bar__title">
          <span class="ellipsis text-weight-bold">{{ store.doc.value.seo.title || "Untitled page" }}</span>
          <PublishBadge v-if="state" :state="state" class="gt-xs" />
          <a v-if="session?.page_url" :href="session.page_url" target="_blank" rel="noopener" class="text-caption gt-sm ellipsis">{{ session.page_url }}</a>
        </div>
        <q-space />
        <SaveStatus :state="autosave.state.value" :error="autosave.error.value" :saved-at="autosave.lastSavedAt.value" @retry="autosave.retry()" />
        <q-btn flat round dense icon="undo" aria-label="Undo (Ctrl+Z)" :disable="!store.canUndo.value" @click="store.undo()" />
        <q-btn flat round dense icon="redo" aria-label="Redo (Ctrl+Shift+Z)" :disable="!store.canRedo.value" @click="store.redo()" />
        <q-btn
          v-if="store.errors.value.length"
          flat
          dense
          no-caps
          color="negative"
          icon="error"
          :label="$q.screen.gt.xs ? `${store.errors.value.length} to fix` : String(store.errors.value.length)"
          :aria-label="`${store.errors.value.length} problems to fix; show the first`"
          @click="showFirstError"
        />
        <span v-if="readOnly" class="view-only">View only</span>
        <q-btn
          v-else
          unelevated
          no-caps
          :color="state === 'published' ? 'grey-4' : 'positive'"
          :text-color="state === 'published' ? 'grey-9' : 'white'"
          :label="publishLabel"
          :loading="publishing"
          @click="publish"
        />
      </q-toolbar>
    </q-header>

    <q-page-container>
      <q-page class="editor">
        <div class="editor__main">
          <q-tabs :model-value="tab" no-caps align="left" active-color="primary" indicator-color="primary" class="editor__tabs" @update:model-value="goTab">
            <q-tab name="build" label="Build" />
            <q-tab name="design" label="Design" />
            <q-tab name="settings" label="Settings" />
          </q-tabs>

          <section v-if="tab === 'build'" aria-label="Blocks" class="q-mt-md">
            <div class="row items-center q-mb-md">
              <q-btn unelevated no-caps color="primary" icon="add" label="Add" class="q-px-md" @click="adding = true" />
              <q-space />
              <span class="text-caption ed-muted gt-xs">Drag <q-icon name="drag_indicator" /> or press Alt+↑ / Alt+↓ to reorder</span>
            </div>
            <q-banner v-for="(e, i) in pageErrors" :key="i" dense rounded class="bg-red-1 text-negative q-mb-sm" role="alert">{{ e.message }}</q-banner>
            <div v-if="!blocks.length" class="ed-card q-pa-lg text-center ed-muted">This page has no blocks yet. Use <b>Add</b> to start.</div>
            <VueDraggable v-else :model-value="blocks" handle=".block-card__handle" :animation="150" class="block-cards" @update="onDrag">
              <BlockCard v-for="(block, i) in blocks" :key="block.id" :store="store" :block="block" :index="i" :count="blocks.length" :assets="assets" :upload="upload" />
            </VueDraggable>
          </section>
          <DesignPanel v-else-if="tab === 'design'" :store="store" :assets="assets" :upload="upload" class="q-mt-md" />
          <SettingsPanel v-else :store="store" :assets="assets" :upload="upload" class="q-mt-md" />
        </div>

        <aside class="editor__preview gt-sm" aria-label="Preview">
          <div class="editor__preview-bar">
            <span class="draft-label">Draft preview</span>
            <q-btn-toggle v-model="width" flat dense :options="sizes.map((s) => ({ value: s.value, icon: s.icon, attrs: { 'aria-label': `${s.label} preview` } }))" />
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
          <div class="text-caption ed-muted text-center q-mt-sm">
            <span v-if="scale < 1">{{ sizes.find((s) => s.value === width)?.label }} ({{ width }} px) shown at {{ Math.round(scale * 100) }}%. </span>Hidden blocks aren't shown. Click a block to edit it.
          </div>
        </aside>
      </q-page>

      <q-page-sticky position="bottom-right" :offset="[16, 16]" class="lt-md">
        <q-btn fab no-caps color="primary" icon="visibility" label="Preview" @click="previewOpen = true" />
      </q-page-sticky>
    </q-page-container>

    <q-dialog v-model="previewOpen" maximized transition-show="slide-up" transition-hide="slide-down">
      <q-card class="tlp-root column no-wrap preview-dialog">
        <q-toolbar class="preview-dialog__bar">
          <q-toolbar-title class="text-subtitle1">Draft preview</q-toolbar-title>
          <q-btn v-close-popup flat no-caps icon="close" label="Close preview" />
        </q-toolbar>
        <div class="col q-pa-sm row justify-center" style="min-height: 0">
          <PagePreview :doc="store.doc.value" :context="context" :width="PREVIEW_WIDTHS.phone" :selected-id="null" @select="openBlock" />
        </div>
      </q-card>
    </q-dialog>

    <AddBlockDialog v-model="adding" :store="store" @added="openBlock" />
    <div class="sr-only" aria-live="polite">{{ announcement }}</div>
  </q-layout>
</template>

<style scoped>
.tlp-editor { background: var(--ed-canvas); color: var(--ed-text); }
.tlp-editor__header { background: var(--ed-card); color: var(--ed-text); }
.editor-bar { gap: 6px; min-height: 60px; }
.view-only { padding: 4px 10px; border-radius: 999px; background: var(--ed-primary-soft); font-size: 0.8rem; font-weight: 600; }
.preview-dialog { background: var(--ed-canvas); }
.preview-dialog__bar { background: var(--ed-card); }
.editor-bar__title { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 0 1 auto; }
/* Blocks column: 380 to 600 px; the preview takes the rest and scales a wide page to fit. */
.editor { display: grid; grid-template-columns: minmax(380px, 600px) minmax(400px, 1fr); gap: 32px; max-width: 1600px; margin: 0 auto; padding: 16px clamp(12px, 3vw, 32px) 96px; align-items: start; }
.editor__main { min-width: 0; width: 100%; }
.editor__tabs { border-bottom: 1px solid var(--ed-border); }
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
