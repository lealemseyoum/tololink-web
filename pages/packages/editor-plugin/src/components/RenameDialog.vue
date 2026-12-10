<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { usePages } from "../config";
import type { PageSummary } from "../contract";
import { errorMessage } from "../notify";
import SlugField from "./SlugField.vue";

/** Rename a page and change its address. A published page moves to the new address on save. */
const props = defineProps<{ page: PageSummary | null; baseUrl: string }>();
const emit = defineEmits<{ saved: [page: PageSummary] }>();
const open = defineModel<boolean>({ required: true });
const { host } = usePages();

const title = ref("");
const slug = ref("");
const slugOk = ref(false);
const saving = ref(false);
const error = ref("");

watch(open, (isOpen) => {
  if (!isOpen || !props.page) return;
  title.value = props.page.title;
  slug.value = props.page.slug;
  error.value = "";
});

const slugChanged = computed(() => props.page !== null && slug.value !== props.page.slug);
const canSave = computed(() => title.value.trim().length > 0 && (!slugChanged.value || slugOk.value) && !saving.value);

async function save(): Promise<void> {
  const page = props.page;
  if (!page || !canSave.value) return;
  saving.value = true;
  error.value = "";
  try {
    const changes: { title?: string; slug?: string } = {};
    if (title.value.trim() !== page.title) changes.title = title.value.trim();
    if (slugChanged.value) changes.slug = slug.value;
    const saved = Object.keys(changes).length ? await host.rename(page.id, changes) : page;
    emit("saved", saved);
    open.value = false;
  } catch (err) {
    error.value = errorMessage(err);
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <q-dialog v-model="open">
    <q-card class="tlp-root rename">
      <form novalidate @submit.prevent="save">
        <q-card-section>
          <h2 class="text-h6 q-my-none">Rename page</h2>
        </q-card-section>
        <q-card-section class="q-gutter-md">
          <q-input v-model="title" outlined autofocus label="Page name" :maxlength="70" counter />
          <SlugField v-model="slug" v-model:valid="slugOk" :base-url="baseUrl" :page-id="page?.id" />
          <p v-if="slugChanged && page?.state !== 'draft'" class="text-caption ed-muted q-mb-none">
            The page moves to the new address; the old one stops working.
          </p>
          <q-banner v-if="error" dense rounded class="bg-red-1 text-negative" role="alert">{{ error }}</q-banner>
        </q-card-section>
        <q-card-actions align="right">
          <q-btn v-close-popup flat no-caps label="Cancel" />
          <q-btn unelevated no-caps color="primary" type="submit" label="Save" :loading="saving" :disable="!canSave" />
        </q-card-actions>
      </form>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.rename { width: min(560px, 92vw); }
</style>
