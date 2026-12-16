<script setup lang="ts">
import { getBlockDefinition, type Block } from "@tololink-pages/core";
import { ArrowDown, ArrowUp, Copy, Ellipsis, GripVertical, Pencil, ChevronUp, Trash2, TriangleAlert, CircleAlert } from "@lucide/vue";
import { computed } from "vue";
import { iconFor } from "../icons";
import { Button } from "../ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "../ui/dropdown-menu";
import { Switch } from "../ui/switch";
import type { Uploader } from "../schema-form/SchemaForm.vue";
import type { EditorStore } from "../store";
import BlockForm from "./BlockForm.vue";

/**
 * One block in the Build tab. Collapsed it shows what the block is and says; "Edit" opens its
 * fields right in the card (one card open at a time: the store's selection).
 */
const props = defineProps<{ store: EditorStore; block: Block; index: number; count: number; assets: Record<string, string>; upload: Uploader | null }>();

const def = computed(() => getBlockDefinition(props.block.type));
const name = computed(() => def.value?.name ?? `Unknown block (${props.block.type})`);
const open = computed(() => props.store.selectedId.value === props.block.id);
const hasProblem = computed(() => props.store.errors.value.some((e) => e.block_id === props.block.id));
const required = computed(() => props.store.isRequired(props.block));

const summary = computed(() => {
  const p = props.block.props as Record<string, unknown>;
  for (const key of ["name", "headline", "label", "text", "title", "address", "alt", "username", "phone"]) if (typeof p[key] === "string" && p[key]) return p[key] as string;
  if (props.block.type === "text") return "Text";
  const items = p["items"];
  if (Array.isArray(items)) return `${items.length} item${items.length === 1 ? "" : "s"}`;
  return name.value;
});

function toggleOpen(): void {
  props.store.selectedId.value = open.value ? null : props.block.id;
}
</script>

<template>
  <article
    class="block-card ed-card"
    :class="{ 'block-card--open': open, 'block-card--hidden': !block.visible, 'block-card--problem': hasProblem }"
    :data-block-card="block.id"
    :aria-label="`${name}${block.visible ? '' : ' (hidden)'}${hasProblem ? ', has a problem' : ''}`"
  >
    <header class="block-card__head">
      <span class="block-card__handle" aria-hidden="true" title="Drag to move"><GripVertical class="size-5" /></span>
      <span class="block-card__labels">
        <component :is="iconFor(def?.icon)" class="ed-muted size-[18px]" />
        <span class="block-card__type">{{ name }}</span>
        <span v-if="block.sample" class="chip chip--sample"><TriangleAlert class="size-3.5" /> Sample content</span>
        <span v-if="!block.visible" class="chip">Hidden</span>
        <span v-if="hasProblem" class="chip chip--problem"><CircleAlert class="size-3.5" /> Needs a fix</span>
      </span>
      <Button variant="ghost" size="sm" class="text-primary" :aria-expanded="open" :aria-label="`${open ? 'Close' : 'Edit'} ${name}`" @click="toggleOpen">
        <component :is="open ? ChevronUp : Pencil" />{{ open ? "Close" : "Edit" }}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger as-child>
          <Button variant="ghost" size="icon-sm" :aria-label="`More actions for ${name}`"><Ellipsis /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" class="tlp-root min-w-[200px]">
          <DropdownMenuItem :disabled="index === 0" @select="store.moveBlock(index, index - 1)"><ArrowUp />Move up</DropdownMenuItem>
          <DropdownMenuItem :disabled="index === count - 1" @select="store.moveBlock(index, index + 1)"><ArrowDown />Move down</DropdownMenuItem>
          <DropdownMenuItem @select="store.duplicateBlock(block.id)"><Copy />Duplicate</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" :disabled="required" @select="store.removeBlock(block.id)">
            <Trash2 />
            <span class="grid">
              <span>Delete</span>
              <span v-if="required" class="text-xs opacity-70">This page type needs it; hide it instead</span>
            </span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>

    <div v-if="!open" class="block-card__summary">
      <button type="button" class="block-card__title ed-focus" @click="toggleOpen">{{ summary }}</button>
      <label class="block-card__toggle">
        {{ block.visible ? "Shown" : "Hidden" }}
        <Switch :model-value="block.visible" :aria-label="`Show ${name} on the page`" @update:model-value="store.toggleVisible(block.id)" />
      </label>
    </div>

    <div v-else class="block-card__body">
      <BlockForm :store="store" :block="block" :assets="assets" :upload="upload" />
      <footer class="block-card__foot">
        <label class="flex items-center gap-2 text-sm">
          <Switch :model-value="block.visible" :aria-label="`Show ${name} on the page`" @update:model-value="store.toggleVisible(block.id)" />
          Show on page
        </label>
        <div class="flex-1" />
        <Button @click="store.selectedId.value = null">Done</Button>
      </footer>
    </div>
  </article>
</template>

<style scoped>
.block-card { padding: 12px 16px; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
.block-card--open { border-color: var(--ed-primary); box-shadow: 0 0 0 1px var(--ed-primary); }
.block-card--problem:not(.block-card--open) { border-color: #e0a3a3; }
.block-card--hidden .block-card__summary { opacity: 0.55; }
.block-card__head { display: flex; align-items: center; gap: 4px; min-height: 32px; }
.block-card__labels { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.block-card__handle { cursor: grab; color: #8a93a6; display: inline-flex; margin-left: -6px; }
.block-card__type { font-size: 0.85rem; font-weight: 600; }
.chip { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border-radius: 6px; font-size: 0.72rem; font-weight: 600; background: #eef0f4; color: #3d4556; }
.chip--sample { background: #fdf0c4; color: #6b4b00; }
.chip--problem { background: #fde2e2; color: #a12020; }
.block-card__summary { display: flex; align-items: center; gap: 12px; padding: 8px 0 2px 26px; }
.block-card__title { flex: 1; min-width: 0; padding: 0; border: 0; background: none; font: inherit; font-size: 1.05rem; font-weight: 700; color: inherit; text-align: start; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.block-card__toggle { flex: none; display: inline-flex; align-items: center; gap: 8px; font-size: 0.8rem; color: var(--ed-muted); }
.block-card__body { padding: 12px 0 0; }
.block-card__foot { display: flex; align-items: center; gap: 8px; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--ed-border); }
</style>
