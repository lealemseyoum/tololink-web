<script setup lang="ts">
import { Loader2 } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { usePages } from "../config";
import type { PageSummary } from "../contract";
import { errorMessage } from "../notify";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Input } from "../ui/input";
import FieldBox from "./FieldBox.vue";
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
  <Dialog v-model:open="open">
    <DialogContent class="tlp-root rename">
      <form class="grid gap-4" novalidate @submit.prevent="save">
        <DialogHeader><DialogTitle>Rename page</DialogTitle></DialogHeader>
        <FieldBox label="Page name" :hint="`${title.length} / 70`">
          <template #default="{ id }"><Input :id="id" v-model="title" autofocus :maxlength="70" /></template>
        </FieldBox>
        <SlugField v-model="slug" v-model:valid="slugOk" :base-url="baseUrl" :page-id="page?.id" />
        <p v-if="slugChanged && page?.state !== 'draft'" class="ed-muted mb-0 text-xs">The page moves to the new address; the old one stops working, and so do QR codes you already printed.</p>
        <Alert v-if="error" variant="destructive" role="alert">{{ error }}</Alert>
        <DialogFooter>
          <Button type="button" variant="ghost" @click="open = false">Cancel</Button>
          <Button type="submit" :disabled="!canSave"><Loader2 v-if="saving" class="animate-spin" />Save</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.rename { width: min(560px, 92vw); max-width: 560px; }
</style>
