<script setup lang="ts">
import { getCatalog } from "@tololink-pages/core";
import { ref } from "vue";
import { useRouter } from "vue-router";
import { localStore } from "../hosts";

const router = useRouter();
const catalog = getCatalog();
const pages = ref(localStore.list());
const typeName = (id: string) => catalog.page_types.find((t) => t.type_id === id)?.name ?? id;

function start(templateId: string): void {
  const id = localStore.create(templateId);
  void router.push({ name: "edit", params: { pageId: id } });
}

function remove(id: string): void {
  localStore.remove(id);
  pages.value = localStore.list();
}
</script>

<template>
  <q-layout view="hHh lpR fFf">
    <q-header bordered class="bg-white text-dark">
      <q-toolbar><q-toolbar-title>Pages</q-toolbar-title></q-toolbar>
    </q-header>
    <q-page-container>
      <q-page class="q-pa-lg" style="max-width: 960px; margin: 0 auto">
        <div class="text-h6 q-mb-md">Start a page</div>
        <div class="row q-col-gutter-md q-mb-xl">
          <div v-for="t in catalog.templates" :key="t.template_id" class="col-12 col-sm-6 col-md-4">
            <q-card tag="button" type="button" flat bordered class="template-card cursor-pointer full-height full-width" :aria-label="`Start a ${typeName(t.page_type_id)} page from the ${t.name} template`" @click="start(t.template_id)">
              <q-card-section>
                <div class="text-caption text-grey-7">{{ typeName(t.page_type_id) }}</div>
                <div class="text-subtitle1">{{ t.name }}</div>
                <div class="text-body2 text-grey-8">{{ t.description }}</div>
              </q-card-section>
            </q-card>
          </div>
        </div>
        <div class="text-h6 q-mb-md">Your pages</div>
        <div v-if="!pages.length" class="text-grey-7">No pages yet. Pick a template above to start one.</div>
        <q-list v-else bordered separator>
          <q-item v-for="p in pages" :key="p.id" clickable :to="{ name: 'edit', params: { pageId: p.id } }">
            <q-item-section>
              <q-item-label>{{ p.title }}</q-item-label>
              <q-item-label caption>{{ typeName(p.page_type) }} · edited {{ new Date(p.updated_at).toLocaleString() }}</q-item-label>
            </q-item-section>
            <q-item-section side>
              <q-btn flat round dense icon="delete" aria-label="Delete page" @click.prevent.stop="remove(p.id)" />
            </q-item-section>
          </q-item>
        </q-list>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<style scoped>
.template-card { text-align: start; font: inherit; color: inherit; background: #fff; }
.template-card:focus-visible { outline: 3px solid #1976d2; outline-offset: 2px; }
</style>
