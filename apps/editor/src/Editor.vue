<script setup lang="ts">
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { migrate, PREVIEW_WIDTHS } from "@tololink-pages/core";
import { useQuasar } from "quasar";
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import { createAutosave } from "./autosave";
import BlockLibrary from "./components/BlockLibrary.vue";
import BlockList from "./components/BlockList.vue";
import PagePreview from "./components/PagePreview.vue";
import PageSettings from "./components/PageSettings.vue";
import PropertiesPanel from "./components/PropertiesPanel.vue";
import SaveStatus from "./components/SaveStatus.vue";
import type { EditorHost, EditorSession } from "./host";
import { createEditorStore, type EditorStore } from "./store";

const props = defineProps<{ host: EditorHost }>();
const $q = useQuasar();

const store = shallowRef<EditorStore | null>(null);
const session = ref<EditorSession | null>(null);
const assets = ref<Record<string, string>>({});
const loadError = ref<string | null>(null);
const publishing = ref(false);
const tab = ref<"blocks" | "page">("blocks");
const leftOpen = ref(false);
const rightOpen = ref(false);
const announcement = ref("");

const sizes = [
  { value: PREVIEW_WIDTHS.phone, icon: "smartphone", label: "Phone" },
  { value: PREVIEW_WIDTHS.tablet, icon: "tablet", label: "Tablet" },
  { value: PREVIEW_WIDTHS.desktop, icon: "desktop_windows", label: "Desktop" },
];
const width = ref<number>(PREVIEW_WIDTHS.phone);

const autosave = createAutosave<PageDocument>((doc) => props.host.save(doc), {
  onSaved: (doc) => store.value?.markSaved(doc),
});

async function load(): Promise<void> {
  loadError.value = null;
  try {
    const s = await props.host.load();
    const next = createEditorStore(migrate(s.document) as unknown as PageDocument);
    session.value = s;
    assets.value = { ...s.assets };
    store.value = next;
  } catch (err) {
    loadError.value = err instanceof Error ? err.message : String(err);
  }
}

const upload = computed(() =>
  props.host.upload
    ? async (file: File) => {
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

watch(
  () => store.value?.doc.value,
  (doc, previous) => {
    const s = store.value;
    if (!doc || !s) return;
    props.host.onChange?.(doc, { valid: s.validation.value.ok, errors: s.errors.value, dirty: s.dirty.value });
    if (previous && s.dirty.value) autosave.schedule(doc);
  },
);

// On a narrow screen the properties drawer opens when a block is selected.
watch(
  () => store.value?.selectedId.value,
  (id) => {
    if (id && !$q.screen.gt.sm) rightOpen.value = true;
  },
);

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function publish(): Promise<void> {
  const s = store.value;
  if (!s || publishing.value) return;
  if (!s.validation.value.ok) {
    showFirstError();
    $q.notify({ message: `Fix ${s.errors.value.length} problem${s.errors.value.length === 1 ? "" : "s"} before publishing.`, type: "warning" });
    return;
  }
  publishing.value = true;
  try {
    await autosave.flush();
    const doc = s.doc.value;
    const { url } = await props.host.publish(doc);
    s.markSaved(doc);
    if (session.value && url) session.value = { ...session.value, page_url: url };
    $q.notify({ message: "Published", ...(url ? { caption: url } : {}), type: "positive" });
  } catch (err) {
    $q.notify({ message: `Couldn't publish: ${message(err)}`, type: "negative", timeout: 0, actions: [{ label: "Dismiss", color: "white" }] });
  } finally {
    publishing.value = false;
  }
}

/** Selects the first block with a problem, or opens page settings for a page-level one. */
function showFirstError(): void {
  const s = store.value;
  const first = s?.errors.value[0];
  if (!s || !first) return;
  if (first.block_id) {
    s.selectedId.value = first.block_id;
    tab.value = "blocks";
    if (!$q.screen.gt.sm) rightOpen.value = true;
  } else if (["theme", "layout", "seo"].includes(String(first.path[0]))) {
    tab.value = "page";
    leftOpen.value = true;
  }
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
    // Move the selected block, the keyboard alternative to dragging.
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
});

defineExpose({ reload: load });
</script>

<template>
  <div v-if="loadError" class="fullscreen flex flex-center column q-gutter-md q-pa-lg text-center" role="alert">
    <q-icon name="error_outline" size="48px" color="negative" />
    <div class="text-h6">This page couldn't be opened.</div>
    <div class="text-grey-8">{{ loadError }}</div>
    <div class="row q-gutter-sm">
      <q-btn outline no-caps label="Try again" @click="load" />
      <q-btn flat no-caps label="All pages" :to="{ name: 'pages' }" />
    </div>
  </div>
  <div v-else-if="!store" class="fullscreen flex flex-center" role="status" aria-label="Loading the page"><q-spinner size="48px" /></div>
  <q-layout v-else view="hHh LpR fFf">
    <q-header bordered class="bg-white text-dark">
      <q-toolbar class="q-gutter-x-xs">
        <q-btn flat round dense icon="arrow_back" aria-label="All pages" :to="{ name: 'pages' }" />
        <q-btn flat round dense icon="view_list" class="lt-md" aria-label="Blocks and page settings" @click="leftOpen = !leftOpen" />
        <q-space class="xs" />
        <q-toolbar-title class="text-subtitle1 ellipsis gt-xs">
          {{ store.doc.value.seo.title || "Untitled page" }}
          <a v-if="session?.page_url" :href="session.page_url" target="_blank" rel="noopener" class="text-caption q-ml-sm gt-sm">{{ session.page_url }}</a>
        </q-toolbar-title>
        <SaveStatus :state="autosave.state.value" :error="autosave.error.value" :saved-at="autosave.lastSavedAt.value" @retry="autosave.retry()" />
        <q-btn flat round dense icon="undo" aria-label="Undo (Ctrl+Z)" :disable="!store.canUndo.value" @click="store.undo()" />
        <q-btn flat round dense icon="redo" aria-label="Redo (Ctrl+Shift+Z)" :disable="!store.canRedo.value" @click="store.redo()" />
        <q-btn-toggle
          v-model="width"
          flat
          dense
          class="gt-xs"
          :options="sizes.map((s) => ({ value: s.value, icon: s.icon, attrs: { 'aria-label': `${s.label} preview` } }))"
        />
        <q-btn
          v-if="store.errors.value.length"
          flat
          dense
          no-caps
          color="negative"
          icon="error"
          :label="`${store.errors.value.length} to fix`"
          :aria-label="`${store.errors.value.length} problems to fix; show the first`"
          @click="showFirstError"
        />
        <q-btn unelevated no-caps color="primary" label="Publish" :loading="publishing" @click="publish" />
        <q-btn flat round dense icon="tune" class="lt-md" aria-label="Block properties" @click="rightOpen = !rightOpen" />
      </q-toolbar>
    </q-header>

    <q-drawer v-model="leftOpen" side="left" show-if-above bordered :width="340" :breakpoint="1023">
      <nav aria-label="Page structure">
        <div class="lt-md row justify-end q-px-sm q-pt-sm">
          <q-btn flat no-caps icon="close" label="Close" @click="leftOpen = false" />
        </div>
        <q-tabs v-model="tab" dense align="justify" no-caps>
          <q-tab name="blocks" label="Blocks" />
          <q-tab name="page" label="Page" />
        </q-tabs>
        <q-separator />
        <template v-if="tab === 'blocks'">
          <div class="q-pa-sm"><BlockLibrary :store="store" /></div>
          <div v-if="!store.doc.value.blocks.length" class="q-pa-md text-grey-8">
            This page has no blocks yet. Use <b>Add block</b> to start with a profile or a link.
          </div>
          <BlockList v-else :store="store" />
          <div class="q-px-md q-pb-md text-caption text-grey-7">Tip: select a block and press Alt+↑ or Alt+↓ to move it.</div>
          <q-banner v-for="(e, i) in store.errors.value.filter((e) => !e.block_id)" :key="i" dense class="bg-red-1 text-negative q-ma-sm" role="alert">{{ e.message }}</q-banner>
        </template>
        <PageSettings v-else :store="store" :assets="assets" :upload="upload" />
      </nav>
    </q-drawer>

    <q-drawer v-model="rightOpen" side="right" show-if-above bordered :width="360" :breakpoint="1023">
      <section aria-label="Block properties">
        <div class="lt-md row justify-end q-px-sm q-pt-sm">
          <q-btn flat no-caps icon="close" label="Done" @click="rightOpen = false" />
        </div>
        <PropertiesPanel :store="store" :assets="assets" :upload="upload" />
      </section>
    </q-drawer>

    <q-page-container>
      <q-page class="row justify-center q-pa-md bg-grey-2 editor-canvas">
        <div v-if="!store.doc.value.blocks.some((b) => b.visible)" class="self-center text-center text-grey-8 q-pa-lg">
          <q-icon name="web" size="48px" />
          <div class="text-subtitle1 q-mt-sm">Nothing to show yet</div>
          <div>Add a block, or show a hidden one, to see your page here.</div>
        </div>
        <PagePreview
          v-else
          :doc="store.doc.value"
          :context="context"
          :width="width"
          :selected-id="store.selectedId.value"
          @select="(id) => (store!.selectedId.value = id)"
        />
      </q-page>
    </q-page-container>
    <div class="sr-only" aria-live="polite">{{ announcement }}</div>
  </q-layout>
</template>

<style scoped>
.editor-canvas { height: calc(100vh - 50px); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
