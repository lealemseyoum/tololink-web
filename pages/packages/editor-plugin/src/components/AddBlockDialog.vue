<script setup lang="ts">
import { BLOCK_CATEGORIES, getBlockDefinition } from "@tololink-pages/core";
import { computed } from "vue";
import type { EditorStore } from "../store";

/** "Add to your page": the blocks this page type allows, grouped, each with a one-line description. */
const props = defineProps<{ store: EditorStore }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ added: [id: string] }>();

const available = computed(() =>
  (props.store.pageType.value?.allowed_blocks ?? []).map((type) => getBlockDefinition(type)).filter((d) => d !== undefined),
);
const groups = computed(() =>
  BLOCK_CATEGORIES.map((c) => ({ ...c, blocks: available.value.filter((d) => d.category === c.id) })).filter((g) => g.blocks.length),
);

const TINTS = ["var(--ed-primary)", "#0E7C66", "#C2410C", "#9D174D", "#7C3AED", "#B45309"];
const tint = (i: number) => TINTS[i % TINTS.length];

function add(type: string): void {
  // New blocks go after the block being edited, or at the end.
  const id = props.store.addBlock(type);
  open.value = false;
  if (id) emit("added", id);
}
</script>

<template>
  <q-dialog v-model="open">
    <q-card class="add-dialog tlp-root">
      <q-card-section class="row items-center q-pb-none">
        <h2 class="text-h6 q-my-none col">Add to your page</h2>
        <q-btn v-close-popup flat round dense icon="close" aria-label="Close" />
      </q-card-section>
      <q-card-section class="q-pt-sm">
        <section v-for="(group, gi) in groups" :key="group.id" class="q-mt-md">
          <h3 class="ed-section-title">{{ group.name }}</h3>
          <div class="add-dialog__grid">
            <button v-for="def in group.blocks" :key="def.type" type="button" class="add-option ed-focus" @click="add(def.type)">
              <span class="add-option__icon" :style="{ background: tint(gi) }"><q-icon :name="def.icon" color="white" size="20px" /></span>
              <span class="add-option__text">
                <span class="add-option__name">{{ def.name }}</span>
                <span class="add-option__desc">{{ def.description }}</span>
              </span>
              <q-icon name="add" size="20px" class="add-option__plus" />
            </button>
          </div>
        </section>
      </q-card-section>
    </q-card>
  </q-dialog>
</template>

<style scoped>
.add-dialog { width: 760px; max-width: 95vw; border-radius: 14px; }
.add-dialog__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 10px; }
.add-option { display: flex; align-items: center; gap: 12px; padding: 12px; text-align: start; border: 1px solid var(--ed-border); border-radius: 10px; background: var(--ed-card); font: inherit; color: inherit; cursor: pointer; }
.add-option:hover { border-color: var(--ed-primary); background: var(--ed-primary-soft); }
.add-option__icon { flex: none; display: grid; place-items: center; width: 36px; height: 36px; border-radius: 8px; }
.add-option__text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.add-option__name { font-weight: 600; }
.add-option__desc { font-size: 0.8rem; color: var(--ed-muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.add-option__plus { flex: none; color: var(--ed-muted); }
</style>
