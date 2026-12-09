<script setup lang="ts">
import type { PageDocument, RenderContext } from "@tololink-pages/blocks";
import { migrate } from "@tololink-pages/core";
import { useQuasar } from "quasar";
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import BlockLibrary from "./components/BlockLibrary.vue";
import BlockList from "./components/BlockList.vue";
import PagePreview from "./components/PagePreview.vue";
import PageSettings from "./components/PageSettings.vue";
import PropertiesPanel from "./components/PropertiesPanel.vue";
import type { EditorHost, EditorSession } from "./host";
import { createEditorStore, type EditorStore } from "./store";

const props = defineProps<{ host: EditorHost }>();
const $q = useQuasar();

const store = shallowRef<EditorStore | null>(null);
const session = ref<EditorSession | null>(null);
const assets = ref<Record<string, string>>({});
const loadError = ref<string | null>(null);
const busy = ref<"saving" | "publishing" | null>(null);
const tab = ref<"blocks" | "page">("blocks");

const sizes = [
  { value: 375, icon: "smartphone", label: "Phone" },
  { value: 768, icon: "tablet", label: "Tablet" },
  { value: 1280, icon: "desktop_windows", label: "Desktop" },
];
const width = ref(375);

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
  (doc) => {
    const s = store.value;
    if (doc && s) props.host.onChange?.(doc, { valid: s.validation.value.ok, errors: s.errors.value, dirty: s.dirty.value });
  },
);

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function save(): Promise<void> {
  const s = store.value;
  if (!s || busy.value) return;
  const doc = s.doc.value;
  busy.value = "saving";
  try {
    await props.host.save(doc);
    s.markSaved(doc);
    $q.notify({ message: "Saved", type: "positive", timeout: 1500 });
  } catch (err) {
    $q.notify({ message: `Couldn't save: ${message(err)}`, type: "negative" });
  } finally {
    busy.value = null;
  }
}

async function publish(): Promise<void> {
  const s = store.value;
  if (!s || busy.value) return;
  if (!s.validation.value.ok) {
    $q.notify({ message: `Fix ${s.errors.value.length} problem(s) before publishing.`, type: "warning" });
    return;
  }
  const doc = s.doc.value;
  busy.value = "publishing";
  try {
    const { url } = await props.host.publish(doc);
    s.markSaved(doc);
    if (session.value && url) session.value = { ...session.value, page_url: url };
    $q.notify({ message: "Published", ...(url ? { caption: url } : {}), type: "positive" });
  } catch (err) {
    $q.notify({ message: `Couldn't publish: ${message(err)}`, type: "negative" });
  } finally {
    busy.value = null;
  }
}

function onKey(event: KeyboardEvent): void {
  const s = store.value;
  if (!s || !(event.ctrlKey || event.metaKey)) return;
  const inField = (event.target as Element | null)?.closest("input, textarea, [contenteditable]");
  if (event.key === "s") {
    event.preventDefault();
    void save();
  } else if (event.key === "z" && !inField) {
    event.preventDefault();
    if (event.shiftKey) s.redo();
    else s.undo();
  }
}

function onBeforeUnload(event: BeforeUnloadEvent): void {
  if (store.value?.dirty.value) event.preventDefault();
}

onMounted(() => {
  void load();
  window.addEventListener("keydown", onKey);
  window.addEventListener("beforeunload", onBeforeUnload);
});
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  window.removeEventListener("beforeunload", onBeforeUnload);
});

defineExpose({ reload: load });
</script>

<template>
  <div v-if="loadError" class="fullscreen flex flex-center column q-gutter-md">
    <div class="text-h6">This page couldn't be opened.</div>
    <div class="text-grey-7">{{ loadError }}</div>
    <q-btn outline label="Try again" @click="load" />
  </div>
  <div v-else-if="!store" class="fullscreen flex flex-center"><q-spinner size="48px" /></div>
  <q-layout v-else view="hHh LpR fFf">
    <q-header bordered class="bg-white text-dark">
      <q-toolbar>
        <q-btn flat round dense icon="arrow_back" aria-label="All pages" :to="{ name: 'pages' }" class="q-mr-sm" />
        <q-toolbar-title class="text-subtitle1">
          {{ store.doc.value.seo.title || "Untitled page" }}
          <span class="text-caption text-grey-7 q-ml-sm">{{ store.dirty.value ? "Unsaved changes" : "Saved" }}</span>
          <a v-if="session?.page_url" :href="session.page_url" target="_blank" rel="noopener" class="text-caption q-ml-sm">{{ session.page_url }}</a>
        </q-toolbar-title>
        <q-btn flat round dense icon="undo" aria-label="Undo" :disable="!store.canUndo.value" @click="store.undo()" />
        <q-btn flat round dense icon="redo" aria-label="Redo" :disable="!store.canRedo.value" @click="store.redo()" />
        <q-btn-toggle v-model="width" flat class="q-mx-md" :options="sizes.map((s) => ({ value: s.value, icon: s.icon, attrs: { 'aria-label': s.label } }))" />
        <q-chip v-if="store.errors.value.length" color="red-1" text-color="negative" icon="error" :label="`${store.errors.value.length} to fix`" />
        <q-btn outline no-caps label="Save" class="q-mr-sm" :loading="busy === 'saving'" :disable="!store.dirty.value" @click="save" />
        <q-btn unelevated no-caps color="primary" label="Publish" :loading="busy === 'publishing'" :disable="!store.validation.value.ok" @click="publish" />
      </q-toolbar>
    </q-header>

    <q-drawer side="left" show-if-above bordered :width="340">
      <q-tabs v-model="tab" dense align="justify" no-caps>
        <q-tab name="blocks" label="Blocks" />
        <q-tab name="page" label="Page" />
      </q-tabs>
      <q-separator />
      <template v-if="tab === 'blocks'">
        <div class="q-pa-sm"><BlockLibrary :store="store" /></div>
        <BlockList :store="store" />
        <q-banner v-for="(e, i) in store.errors.value.filter((e) => !e.block_id)" :key="i" dense class="bg-red-1 text-negative q-ma-sm">{{ e.message }}</q-banner>
      </template>
      <PageSettings v-else :store="store" :assets="assets" :upload="upload" />
    </q-drawer>

    <q-drawer side="right" show-if-above bordered :width="360">
      <PropertiesPanel :store="store" :assets="assets" :upload="upload" />
    </q-drawer>

    <q-page-container>
      <q-page class="row justify-center q-pa-md bg-grey-2" style="height: calc(100vh - 50px)">
        <PagePreview :doc="store.doc.value" :context="context" :width="width" :selected-id="store.selectedId.value" @select="(id) => (store!.selectedId.value = id)" />
      </q-page>
    </q-page-container>
  </q-layout>
</template>
