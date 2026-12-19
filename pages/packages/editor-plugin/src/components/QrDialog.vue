<script setup lang="ts">
import { Download, Link as LinkIcon, Loader2 } from "@lucide/vue";
import { onBeforeUnmount, ref, watch } from "vue";
import { usePages } from "../config";
import type { PageSummary } from "../contract";
import { errorMessage, useNotify } from "../notify";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";

/**
 * The QR code of a published page: a preview, a few colours, and SVG (print) or PNG downloads.
 * The code holds the page's address, so it keeps working as long as the address does.
 */
const props = defineProps<{ page: PageSummary | null }>();
const open = defineModel<boolean>({ required: true });
const { host } = usePages();
const notify = useNotify();

/** Dark colours that read well on white (contrast of at least 4.5:1, which the server also requires). */
const COLOURS = [
  { name: "Black", value: "#000000" },
  { name: "Red", value: "#b91c1c" },
  { name: "Orange", value: "#b45309" },
  { name: "Green", value: "#15803d" },
  { name: "Blue", value: "#1d4ed8" },
  { name: "Purple", value: "#6d28d9" },
  { name: "Pink", value: "#be185d" },
];

const dark = ref(COLOURS[0]!.value);
const preview = ref("");
const loading = ref(false);
const downloading = ref(false);
const error = ref("");
let latest = 0;

function forget(): void {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = "";
}

async function render(): Promise<void> {
  const page = props.page;
  if (!page || !host.qrCode) return;
  const ticket = ++latest;
  loading.value = true;
  error.value = "";
  try {
    const blob = await host.qrCode(page.id, { format: "svg", dark: dark.value });
    if (ticket !== latest) return; // a newer colour was picked meanwhile
    forget();
    preview.value = URL.createObjectURL(blob);
  } catch (err) {
    if (ticket === latest) error.value = errorMessage(err);
  } finally {
    if (ticket === latest) loading.value = false;
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    dark.value = COLOURS[0]!.value;
    void render();
  } else {
    latest++;
    forget();
  }
});
watch(dark, () => {
  if (open.value) void render();
});
onBeforeUnmount(forget);

async function download(format: "svg" | "png"): Promise<void> {
  const page = props.page;
  if (!page || !host.qrCode) return;
  downloading.value = true;
  try {
    const blob = await host.qrCode(page.id, format === "png" ? { format, size: 1024, dark: dark.value } : { format, dark: dark.value });
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = `${page.slug}-qr.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  } catch (err) {
    notify(`Couldn't download the QR code: ${errorMessage(err)}`, "negative");
  } finally {
    downloading.value = false;
  }
}

async function copyLink(): Promise<void> {
  if (!props.page) return;
  try {
    await navigator.clipboard.writeText(props.page.url);
    notify("Link copied", "positive", props.page.url);
  } catch {
    notify("Couldn't copy the link", "warning", props.page.url);
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent class="tlp-root qr-dialog">
      <DialogHeader>
        <DialogTitle>QR code</DialogTitle>
        <DialogDescription v-if="page">Scanning it opens {{ page.url }}. Visits from scans show in the page's analytics under the source "qr".</DialogDescription>
      </DialogHeader>

      <div class="qr-dialog__preview" data-testid="page-qr-preview">
        <Loader2 v-if="loading && !preview" class="size-8 animate-spin text-primary" role="status" aria-label="Making the QR code" />
        <img v-else-if="preview" :src="preview" :alt="`QR code for ${page?.title ?? 'the page'}`" width="224" height="224" />
      </div>
      <Alert v-if="error" variant="destructive" role="alert">{{ error }}</Alert>

      <fieldset class="qr-dialog__colours">
        <legend class="ed-muted text-xs">Colour</legend>
        <label v-for="c in COLOURS" :key="c.value" class="qr-dialog__swatch" :class="{ 'qr-dialog__swatch--on': dark === c.value }" :style="{ background: c.value }">
          <input v-model="dark" type="radio" name="qr-colour" :value="c.value" :aria-label="c.name" />
        </label>
      </fieldset>
      <p class="ed-muted mb-0 text-xs">If you change the page's address later, QR codes you already printed stop working.</p>

      <DialogFooter class="qr-dialog__actions">
        <Button type="button" variant="ghost" @click="copyLink"><LinkIcon />Copy link</Button>
        <Button type="button" variant="outline" :disabled="!preview || downloading" @click="download('png')"><Download />PNG</Button>
        <Button type="button" :disabled="!preview || downloading" @click="download('svg')"><Download />SVG (for print)</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.qr-dialog { width: min(440px, 92vw); max-width: 440px; }
.qr-dialog__preview { display: grid; place-items: center; min-height: 248px; border: 1px solid var(--ed-border); border-radius: 14px; background: #fff; padding: 12px; }
.qr-dialog__colours { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; border: 0; margin: 0; padding: 0; }
.qr-dialog__colours legend { float: left; margin-right: 10px; padding: 0; }
.qr-dialog__swatch { position: relative; width: 28px; height: 28px; border-radius: 50%; cursor: pointer; box-shadow: 0 0 0 2px #fff, 0 0 0 3px var(--ed-border); }
.qr-dialog__swatch--on { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--ed-primary, #1d4ed8); }
.qr-dialog__swatch input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
.qr-dialog__swatch:focus-within { outline: 2px solid var(--ed-primary, #1d4ed8); outline-offset: 3px; }
.qr-dialog__actions { flex-wrap: wrap; }
</style>
