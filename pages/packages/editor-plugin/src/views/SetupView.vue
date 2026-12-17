<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { createBlank, createFromTemplate, getCatalog, isSampleAssetId, mapAssetIds, sampleAssetIds, slugify } from "@tololink-pages/core";
import { ArrowLeft, ArrowRight, Loader2, X } from "@lucide/vue";
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import PageThumbnail from "../components/PageThumbnail.vue";
import FieldBox from "../components/FieldBox.vue";
import SlugField from "../components/SlugField.vue";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { usePages } from "../config";
import type { PagesContext } from "../contract";
import { errorMessage } from "../notify";
import { atLimit } from "../usage";
import { loadSampleImages, sampleFile } from "../samples";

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
const addingPictures = ref(false);
const createError = ref("");

watch(name, (value) => {
  nameError.value = "";
  if (!slugTouched.value) slug.value = slugify(value);
});
function onSlug(value: string): void {
  slugTouched.value = true;
  slug.value = value;
}

/** Uploads the template's pictures to the new page and saves the page with their real ids. Never throws. */
async function addSamplePictures(pageId: string, document: PageDocument): Promise<void> {
  const wanted = sampleAssetIds(document);
  const editor = host.editorHost(pageId);
  if (!wanted.length || !editor.upload) return;
  try {
    addingPictures.value = true;
    const images = await loadSampleImages();
    const upload = editor.upload.bind(editor);
    const results = await Promise.allSettled(wanted.map(async (id) => [id, (await upload(sampleFile(images[id]!))).asset_id] as const));
    const uploaded = new Map(results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
    if (!uploaded.size) return;
    await editor.save(mapAssetIds(document, (id) => (isSampleAssetId(id) ? (uploaded.get(id) ?? null) : id)) as unknown as Record<string, unknown>);
  } catch {
    // The page exists without its sample pictures; the author can add their own.
  } finally {
    addingPictures.value = false;
  }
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
    // The template's sample pictures can't be stored until the page exists: create it without them,
    // then upload them to it. A page that could not get its pictures is still a good page.
    const withoutSamples = mapAssetIds(document, (id) => (isSampleAssetId(id) ? null : id));
    const page = await host.create({ title, slug: slug.value, document: withoutSamples as unknown as Record<string, unknown> });
    await addSamplePictures(page.id, document);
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
    <div v-if="!doc" class="p-10 text-center">
      <p>That template doesn't exist.</p>
      <Button as-child><router-link :to="{ name: names.templates }">Choose a template</router-link></Button>
    </div>
    <template v-else>
      <form class="setup__form" novalidate @submit.prevent="create">
        <div class="setup__fields grid gap-4">
          <div>
            <h1 class="ed-page-title">Name your page</h1>
            <p class="ed-muted mt-2">
              {{ template ? `${template.name} template` : "Blank page" }} · {{ pageType?.name }}. The name shows in your pages list and is the title search engines and link previews show. You can change both later.
            </p>
          </div>
          <Alert v-if="context && !context.can_edit" class="notice" role="alert">You can view pages but not create them.</Alert>
          <Alert v-else-if="full" class="notice flex items-center justify-between" role="alert">
            <span>You've used all {{ context?.limit }} pages on your plan. Delete a page or upgrade to create more.</span>
            <Button v-if="host.upgrade" type="button" variant="ghost" class="text-primary" @click="host.upgrade('pages.max')">Upgrade</Button>
          </Alert>
          <FieldBox label="Page name" :hint="`${name.length} / 70`" :error="nameError || undefined">
            <template #default="{ id, invalid }"><Input :id="id" v-model="name" autofocus :maxlength="70" :disabled="blocked" :aria-invalid="invalid" /></template>
          </FieldBox>
          <SlugField v-if="context" :model-value="slug" v-model:valid="slugOk" :base-url="context.base_url" :disable="blocked" @update:model-value="onSlug" />
          <Alert v-if="contextError" variant="destructive" role="alert">{{ contextError }}</Alert>
          <Alert v-if="createError" variant="destructive" role="alert">Couldn't create the page: {{ createError }}</Alert>
        </div>
        <div class="setup__footer">
          <Button type="button" variant="ghost" as-child>
            <router-link :to="{ name: names.templates, query: pageType ? { type: pageType.type_id } : {} }"><ArrowLeft />Back</router-link>
          </Button>
          <Button type="submit" :disabled="blocked || !context || (name.trim() !== '' && !slugOk) || creating">
            <Loader2 v-if="creating" class="animate-spin" />{{ addingPictures ? "Adding sample pictures…" : "Create page" }}<ArrowRight />
          </Button>
        </div>
      </form>
      <aside class="setup__preview" aria-label="Template preview">
        <Button variant="ghost" size="icon" aria-label="Close and go back to your pages" class="setup__close" as-child>
          <router-link :to="{ name: names.list }"><X /></router-link>
        </Button>
        <div class="phone"><PageThumbnail :doc="doc" :scale="0.8" :height="560" /></div>
      </aside>
    </template>
  </div>
</template>

<style scoped>
.setup { min-height: calc(100dvh - var(--tlp-header-height, 56px)); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 480px); background: var(--ed-card); color: var(--ed-text); }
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
