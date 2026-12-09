<script setup lang="ts">
import { registeredBlockTypes, type PageDocument, type RenderContext } from "@tololink-pages/blocks";
import { fixtures } from "@tololink-pages/fixtures";
import { ref } from "vue";
import PreviewFrame from "./components/PreviewFrame.vue";

// Scaffold: a fixture stands in for GET /api/v1/pages/{id} until the backend module exists.
const sample = fixtures["link-in-bio-basic"]!;
const doc = ref(structuredClone(sample.doc) as PageDocument);
const context = ref<RenderContext>({ ...(structuredClone(sample.context) as RenderContext), links: {}, beaconUrl: null });

const sizes = [
  { label: "Phone", value: 375, icon: "smartphone" },
  { label: "Tablet", value: 768, icon: "tablet" },
  { label: "Desktop", value: 1280, icon: "desktop_windows" },
];
const width = ref(375);
const selected = ref<string | null>(null);

function toggle(id: string): void {
  const block = doc.value.blocks.find((b) => b.id === id);
  if (block) block.visible = !block.visible;
}
</script>

<template>
  <q-layout view="hHh LpR fFf">
    <q-header bordered class="bg-white text-dark">
      <q-toolbar>
        <q-toolbar-title>{{ doc.seo.title }}</q-toolbar-title>
        <q-btn-toggle v-model="width" :options="sizes.map((s) => ({ value: s.value, icon: s.icon, attrs: { 'aria-label': s.label } }))" flat />
        <q-btn color="primary" label="Publish" class="q-ml-md" disable />
      </q-toolbar>
    </q-header>

    <q-drawer side="left" show-if-above bordered :width="260">
      <q-list>
        <q-item-label header>Block library</q-item-label>
        <q-item v-for="type in registeredBlockTypes()" :key="type" dense>
          <q-item-section>{{ type }}</q-item-section>
        </q-item>
      </q-list>
    </q-drawer>

    <q-drawer side="right" show-if-above bordered :width="320">
      <q-list>
        <q-item-label header>Blocks on this page</q-item-label>
        <q-item v-for="block in doc.blocks" :key="block.id" clickable :active="selected === block.id" @click="selected = block.id">
          <q-item-section>{{ block.type }}</q-item-section>
          <q-item-section side>
            <q-btn flat round dense :icon="block.visible ? 'visibility' : 'visibility_off'" :aria-label="block.visible ? 'Hide block' : 'Show block'" @click.stop="toggle(block.id)" />
          </q-item-section>
        </q-item>
      </q-list>
    </q-drawer>

    <q-page-container>
      <q-page class="row justify-center q-pa-md" style="height: calc(100vh - 50px)">
        <PreviewFrame :doc="doc" :context="context" :width="width" />
      </q-page>
    </q-page-container>
  </q-layout>
</template>
