<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { createBlank, createFromTemplate, getCatalog } from "@tololink-pages/core";
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import PageThumbnail from "../components/PageThumbnail.vue";
import { localStore } from "../hosts";
import type { PageSource } from "../hosts/local";

/**
 * Step 2 of creating a page: name it, with the chosen template previewed beside the form. The
 * page is only created here. (A host can add its own fields to this step later, such as the
 * page's address; see issue #17.)
 */
const route = useRoute();
const router = useRouter();
const catalog = getCatalog();

const source = computed<PageSource | null>(() => {
  const { template, blank } = route.query;
  if (typeof template === "string" && catalog.templates.some((t) => t.template_id === template)) return { template };
  if (typeof blank === "string" && catalog.page_types.some((t) => t.type_id === blank)) return { blank };
  return null;
});
const doc = computed(() => {
  const s = source.value;
  if (!s) return null;
  return ("template" in s ? createFromTemplate(s.template) : createBlank(s.blank)) as unknown as PageDocument;
});
const template = computed(() => (source.value && "template" in source.value ? catalog.templates.find((t) => t.template_id === (source.value as { template: string }).template) : null));
const pageType = computed(() => catalog.page_types.find((t) => t.type_id === doc.value?.page_type.id));

const name = ref("");
const error = ref("");

function create(): void {
  if (!source.value) return;
  if (!name.value.trim()) {
    error.value = "Give your page a name.";
    return;
  }
  const id = localStore.create(source.value, name.value);
  void router.replace({ name: "edit", params: { pageId: id, tab: "build" } });
}
</script>

<template>
  <div class="setup">
    <div v-if="!doc" class="q-pa-xl text-center">
      <p>That template doesn't exist.</p>
      <q-btn unelevated no-caps color="primary" label="Choose a template" :to="{ name: 'templates' }" />
    </div>
    <template v-else>
      <form class="setup__form" novalidate @submit.prevent="create">
        <div class="setup__fields">
          <h1 class="ed-page-title">Name your page</h1>
          <p class="ed-muted q-mt-sm">
            {{ template ? `${template.name} template` : "Blank page" }} · {{ pageType?.name }}. Only you see this name in your pages list; it's also the title search engines and link previews show. You can change it later in Settings.
          </p>
          <q-input
            v-model="name"
            outlined
            autofocus
            label="Page name"
            :maxlength="70"
            counter
            :error="Boolean(error)"
            :error-message="error"
            class="q-mt-lg"
            @update:model-value="error = ''"
          />
        </div>
        <div class="setup__footer">
          <q-btn flat no-caps icon="arrow_back" label="Back" :to="{ name: 'templates', query: pageType ? { type: pageType.type_id } : {} }" />
          <q-btn unelevated no-caps color="primary" type="submit" icon-right="arrow_forward" label="Create page" />
        </div>
      </form>
      <aside class="setup__preview" aria-label="Template preview">
        <q-btn flat round icon="close" aria-label="Close and go back to your pages" :to="{ name: 'pages' }" class="setup__close" />
        <div class="phone"><PageThumbnail :doc="doc" :scale="0.8" :height="560" /></div>
      </aside>
    </template>
  </div>
</template>

<style scoped>
.setup { min-height: 100vh; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 480px); background: #fff; }
.setup__form { display: flex; flex-direction: column; justify-content: space-between; padding: 40px clamp(16px, 5vw, 64px) 24px; max-width: 640px; }
.setup__footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 32px; padding: 12px; border: 1px solid var(--ed-border); border-radius: var(--ed-radius); position: sticky; bottom: 16px; background: #fff; }
.setup__preview { position: relative; background: var(--ed-canvas); display: flex; align-items: center; justify-content: center; padding: 48px 24px; }
.setup__close { position: absolute; top: 12px; right: 12px; }
.phone { border: 10px solid #1d2433; border-radius: 34px; overflow: hidden; box-shadow: 0 12px 40px rgba(20, 30, 60, 0.18); }
@media (max-width: 899px) {
  .setup { grid-template-columns: 1fr; }
  .setup__preview { order: -1; padding: 8px; background: #fff; justify-content: flex-end; }
  .setup__close { position: static; }
  .phone { display: none; }
}
</style>
