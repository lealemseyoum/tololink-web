<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { getCatalog, migrate } from "@tololink-pages/core";
import { useQuasar } from "quasar";
import { computed, ref, shallowRef } from "vue";
import PageThumbnail from "../components/PageThumbnail.vue";
import PublishBadge from "../components/PublishBadge.vue";
import { localStore } from "../hosts";

const $q = useQuasar();
const catalog = getCatalog();
// shallowRef: the stored documents stay plain objects (migrate() clones them, which a proxy refuses).
const pages = shallowRef(localStore.list());
const search = ref("");
const typeName = (id: string) => catalog.page_types.find((t) => t.type_id === id)?.name ?? id;

const shown = computed(() => {
  const q = search.value.trim().toLowerCase();
  return pages.value.filter((p) => !q || p.title.toLowerCase().includes(q) || typeName(p.page_type).toLowerCase().includes(q));
});

/** The page as it renders, for the thumbnail; null if it can't be read. */
function preview(document: unknown): PageDocument | null {
  try {
    return migrate(document) as unknown as PageDocument;
  } catch {
    return null;
  }
}

function edited(iso: string): string {
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function remove(id: string, title: string): void {
  $q.dialog({
    title: "Delete this page?",
    message: `"${title}" will be removed from this browser. This can't be undone.`,
    cancel: { flat: true, noCaps: true, label: "Cancel" },
    ok: { color: "negative", unelevated: true, noCaps: true, label: "Delete page" },
  }).onOk(() => {
    localStore.remove(id);
    pages.value = localStore.list();
  });
}
</script>

<template>
  <q-layout view="hHh lpR fFf">
    <q-header class="bg-white text-dark" bordered>
      <q-toolbar>
        <q-icon name="auto_awesome_mosaic" color="primary" size="28px" class="q-mr-sm" />
        <q-toolbar-title class="text-weight-bold">ToloLink Pages</q-toolbar-title>
      </q-toolbar>
    </q-header>
    <q-page-container>
      <q-page class="pages-list q-pa-md q-pa-sm-lg">
        <div class="row items-center q-mb-lg q-gutter-y-sm">
          <h1 class="ed-page-title col">Pages</h1>
          <q-btn unelevated no-caps color="primary" icon="add" label="Create page" :to="{ name: 'templates' }" />
        </div>

        <div v-if="!pages.length" class="ed-card empty q-pa-xl text-center">
          <q-icon name="web" size="56px" color="primary" />
          <h2 class="text-h6 q-mt-md q-mb-sm">Create your first page</h2>
          <p class="ed-muted q-mb-lg">Start from a template for a link-in-bio, a business card, a product catalogue or a campaign, then make it yours.</p>
          <q-btn unelevated no-caps color="primary" label="Create your first page" :to="{ name: 'templates' }" />
        </div>

        <template v-else>
          <q-input v-model="search" outlined dense bg-color="white" placeholder="Search pages" class="q-mb-md search" aria-label="Search pages" clearable>
            <template #prepend><q-icon name="search" /></template>
          </q-input>
          <ul class="page-cards">
            <li v-for="p in shown" :key="p.id" class="ed-card page-card">
              <router-link :to="{ name: 'edit', params: { pageId: p.id, tab: 'build' } }" class="page-card__thumb" tabindex="-1" aria-hidden="true">
                <PageThumbnail v-if="preview(p.document)" :doc="preview(p.document)!" :assets="p.assets" :scale="0.24" :height="150" />
              </router-link>
              <div class="page-card__body">
                <router-link :to="{ name: 'edit', params: { pageId: p.id, tab: 'build' } }" class="page-card__title ed-focus">{{ p.title }}</router-link>
                <div class="ed-muted text-caption q-mt-xs">{{ typeName(p.page_type) }} · edited {{ edited(p.updated_at) }}</div>
                <div class="q-mt-sm"><PublishBadge :state="p.state" /></div>
              </div>
              <div class="page-card__actions">
                <q-btn flat round dense icon="edit" :aria-label="`Edit ${p.title}`" :to="{ name: 'edit', params: { pageId: p.id, tab: 'build' } }" />
                <q-btn flat round dense icon="palette" :aria-label="`Design ${p.title}`" :to="{ name: 'edit', params: { pageId: p.id, tab: 'design' } }" />
                <q-btn flat round dense icon="more_horiz" :aria-label="`More actions for ${p.title}`">
                  <q-menu anchor="bottom right" self="top right">
                    <q-list style="min-width: 180px">
                      <q-item v-close-popup clickable class="text-negative" @click="remove(p.id, p.title)">
                        <q-item-section avatar><q-icon name="delete" /></q-item-section>
                        <q-item-section>Delete page</q-item-section>
                      </q-item>
                    </q-list>
                  </q-menu>
                </q-btn>
              </div>
            </li>
          </ul>
          <p v-if="!shown.length" class="ed-muted">No pages match "{{ search }}".</p>
          <p v-else class="text-center ed-muted text-caption q-mt-lg">That's all your pages.</p>
        </template>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<style scoped>
.pages-list { max-width: 1040px; margin: 0 auto; }
.search { max-width: 360px; }
.page-cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; }
.page-card { display: flex; align-items: center; gap: 16px; padding: 12px 16px; }
.page-card__thumb { flex: none; border: 1px solid var(--ed-border); border-radius: 14px; overflow: hidden; }
.page-card__body { flex: 1; min-width: 0; }
.page-card__title { font-size: 1.15rem; font-weight: 700; color: inherit; text-decoration: none; overflow-wrap: anywhere; }
.page-card__title:hover { text-decoration: underline; }
.page-card__actions { display: flex; gap: 4px; flex: none; }
.empty { max-width: 560px; margin: 48px auto; }
@media (max-width: 599px) {
  .page-card { flex-wrap: wrap; }
  .page-card__thumb { display: none; }
}
</style>
