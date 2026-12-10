<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { createBlank, createFromTemplate, getCatalog, slugify } from "@tololink-pages/core";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import PageThumbnail from "../components/PageThumbnail.vue";
import SlugField from "../components/SlugField.vue";
import { usePages } from "../config";
import type { PagesContext } from "../contract";
import { errorMessage } from "../notify";
import { atLimit } from "../usage";

/**
 * Step 2 of creating a page: name it and pick its address, with the chosen template previewed
 * beside the form. The page is created here, through the host, which may still refuse it (plan
 * limit, address taken); its message is shown under the form.
 */
const route = useRoute();
const router = useRouter();
const { host, names } = usePages();
const catalog = getCatalog();

type Source = { template: string } | { blank: string };
const source = computed<Source | null>(() => {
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
const template = computed(() => {
  const s = source.value;
  return s && "template" in s ? catalog.templates.find((t) => t.template_id === s.template) : null;
});
const pageType = computed(() => catalog.page_types.find((t) => t.type_id === doc.value?.page_type.id));

const context = ref<PagesContext | null>(null);
const contextError = ref("");
onMounted(async () => {
  try {
    context.value = await host.getContext();
  } catch (err) {
    contextError.value = errorMessage(err);
  }
});
const full = computed(() => atLimit(context.value));
const blocked = computed(() => !!context.value && (!context.value.can_edit || full.value));

const name = ref("");
const nameError = ref("");
const slug = ref("");
const slugOk = ref(false);
/** The address follows the name until the user edits it. */
const slugTouched = ref(false);
const creating = ref(false);
const createError = ref("");

watch(name, (value) => {
  nameError.value = "";
  if (!slugTouched.value) slug.value = slugify(value);
});
function onSlug(value: string): void {
  slugTouched.value = true;
  slug.value = value;
}

async function create(): Promise<void> {
  const d = doc.value;
  if (!d || creating.value || blocked.value) return;
  const title = name.value.trim();
  if (!title) {
    nameError.value = "Give your page a name.";
    return;
  }
  if (!slugOk.value) return;
  creating.value = true;
  createError.value = "";
  try {
    const document = { ...d, seo: { ...d.seo, title: title.slice(0, 70) } };
    const page = await host.create({ title, slug: slug.value, document: document as unknown as Record<string, unknown> });
    void router.replace({ name: names.edit, params: { pageId: page.id, tab: "build" } });
  } catch (err) {
    createError.value = errorMessage(err);
  } finally {
    creating.value = false;
  }
}
</script>

<template>
  <div class="tlp-root setup">
    <div v-if="!doc" class="q-pa-xl text-center">
      <p>That template doesn't exist.</p>
      <q-btn unelevated no-caps color="primary" label="Choose a template" :to="{ name: names.templates }" />
    </div>
    <template v-else>
      <form class="setup__form" novalidate @submit.prevent="create">
        <div class="setup__fields">
          <h1 class="ed-page-title">Name your page</h1>
          <p class="ed-muted q-mt-sm">
            {{ template ? `${template.name} template` : "Blank page" }} · {{ pageType?.name }}. The name shows in your pages list and is the title search engines and link previews show. You can change both later.
          </p>
          <q-banner v-if="context && !context.can_edit" rounded class="notice q-mt-md" role="alert">You can view pages but not create them.</q-banner>
          <q-banner v-else-if="full" rounded class="notice q-mt-md" role="alert">
            You've used all {{ context?.limit }} pages on your plan. Delete a page or upgrade to create more.
            <template v-if="host.upgrade" #action><q-btn flat no-caps color="primary" label="Upgrade" @click="host.upgrade('pages.max')" /></template>
          </q-banner>
          <q-input
            v-model="name"
            outlined
            autofocus
            label="Page name"
            :maxlength="70"
            counter
            :disable="blocked"
            :error="Boolean(nameError)"
            :error-message="nameError"
            class="q-mt-lg"
          />
          <SlugField v-if="context" :model-value="slug" v-model:valid="slugOk" :base-url="context.base_url" :disable="blocked" class="q-mt-md" @update:model-value="onSlug" />
          <q-banner v-if="contextError" dense rounded class="bg-red-1 text-negative q-mt-md" role="alert">{{ contextError }}</q-banner>
          <q-banner v-if="createError" dense rounded class="bg-red-1 text-negative q-mt-md" role="alert">Couldn't create the page: {{ createError }}</q-banner>
        </div>
        <div class="setup__footer">
          <q-btn flat no-caps icon="arrow_back" label="Back" :to="{ name: names.templates, query: pageType ? { type: pageType.type_id } : {} }" />
          <q-btn unelevated no-caps color="primary" type="submit" icon-right="arrow_forward" label="Create page" :loading="creating" :disable="blocked || !context || (name.trim() !== '' && !slugOk)" />
        </div>
      </form>
      <aside class="setup__preview" aria-label="Template preview">
        <q-btn flat round icon="close" aria-label="Close and go back to your pages" :to="{ name: names.list }" class="setup__close" />
        <div class="phone"><PageThumbnail :doc="doc" :scale="0.8" :height="560" /></div>
      </aside>
    </template>
  </div>
</template>

<style scoped>
.setup { min-height: inherit; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 480px); background: var(--ed-card); color: var(--ed-text); }
.setup__form { display: flex; flex-direction: column; justify-content: space-between; padding: 40px clamp(16px, 5vw, 64px) 24px; max-width: 640px; }
.setup__footer { display: flex; justify-content: space-between; gap: 12px; margin-top: 32px; padding: 12px; border: 1px solid var(--ed-border); border-radius: var(--ed-radius); position: sticky; bottom: 16px; background: var(--ed-card); }
.setup__preview { position: relative; background: var(--ed-canvas); display: flex; align-items: center; justify-content: center; padding: 48px 24px; }
.setup__close { position: absolute; top: 12px; right: 12px; }
.notice { background: var(--ed-primary-soft); }
.phone { border: 10px solid var(--ed-phone-frame); border-radius: 34px; overflow: hidden; box-shadow: 0 12px 40px rgba(20, 30, 60, 0.18); }
@media (max-width: 899px) {
  .setup { grid-template-columns: 1fr; }
  .setup__preview { order: -1; padding: 8px; background: var(--ed-card); justify-content: flex-end; }
  .setup__close { position: static; }
  .phone { display: none; }
}
</style>
