<script setup lang="ts">
import type { PageDocument } from "@tololink-pages/blocks";
import { createFromTemplate, getCatalog } from "@tololink-pages/core";
import { ArrowRight } from "@lucide/vue";
import { computed } from "vue";
import { usePages } from "../config";
import { iconFor } from "../icons";
import { Button } from "../ui/button";
import PageThumbnail from "./PageThumbnail.vue";

/**
 * What the Pages list shows before the first page: what a page is (two real templates, drawn the
 * way they render), then one card per page type that opens the template picker already filtered
 * to it. People without edit rights, or on a full plan, only get the explanation.
 */
const props = defineProps<{ canCreate: boolean; canEdit: boolean }>();
const { names } = usePages();
const catalog = getCatalog();

/** The first two page types' default templates stand in for "what you'll get". */
const showcase = computed(() =>
  catalog.page_types.slice(0, 2).map((t) => ({ id: t.default_template_id, doc: createFromTemplate(t.default_template_id) as unknown as PageDocument })),
);
const heading = computed(() => (props.canEdit ? "One page for everything you share" : "No pages yet"));
</script>

<template>
  <section class="empty" aria-labelledby="empty-title" data-test="empty">
    <div class="empty__hero" data-test="empty-banner">
      <div class="empty__copy">
        <h2 id="empty-title" class="empty__title">{{ heading }}</h2>
        <p class="ed-muted empty__lead">
          Put your links, contact details, products or an event on one page that opens from a short link or a QR code. Start from a template, then make it yours.
        </p>
        <Button v-if="canCreate" as-child size="lg"><router-link :to="{ name: names.templates }">Create your first page<ArrowRight /></router-link></Button>
      </div>
      <div class="empty__showcase" aria-hidden="true">
        <div v-for="(s, i) in showcase" :key="s.id" class="empty__phone" :class="`empty__phone--${i}`"><PageThumbnail :doc="s.doc" :scale="0.58" :height="330" /></div>
      </div>
    </div>

    <template v-if="canCreate">
      <h3 class="empty__sub">Start from a use case</h3>
      <ul class="empty__cards">
        <li v-for="t in catalog.page_types" :key="t.type_id">
          <router-link :to="{ name: names.templates, query: { type: t.type_id } }" class="use-case ed-focus" :data-test="`use-case-${t.type_id}`">
            <span class="use-case__icon"><component :is="iconFor(t.icon)" class="size-5" /></span>
            <span class="use-case__text">
              <span class="use-case__name">{{ t.name }}</span>
              <span class="use-case__desc">{{ t.description }}</span>
            </span>
            <span class="use-case__go">Get started<ArrowRight class="size-4" /></span>
          </router-link>
        </li>
      </ul>
    </template>
  </section>
</template>

<style scoped>
/*
 * The same landing as the dashboard's EmptyLanding (Links, QR Codes, Campaigns): a banner with the
 * art, then "start" cards. Sizes are copied from it on purpose; change one, change both.
 */
.empty { display: grid; gap: 32px; padding-block: 8px; }
.empty__hero { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 32px; padding: 24px; border: 1px solid var(--ed-border); border-radius: 16px; background: var(--ed-primary-soft); overflow: hidden; }
.empty__copy { display: grid; gap: 16px; justify-items: start; max-width: 448px; }
.empty__title { margin: 0; font-size: 1.5rem; line-height: 1.25; font-weight: 700; }
.empty__lead { margin: 0; }
.empty__showcase { position: relative; width: 340px; height: 340px; }
.empty__phone { position: absolute; top: 0; border-radius: 14px; box-shadow: 0 10px 30px rgba(20, 30, 60, 0.18); }
.empty__phone--0 { left: 0; top: 8px; transform: rotate(-5deg); }
.empty__phone--1 { right: 0; top: 28px; transform: rotate(4deg); }
.empty__sub { margin: 0 0 -16px; font-size: 1rem; line-height: 1.5; font-weight: 700; }
.empty__cards { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr; gap: 12px; }
.use-case { display: grid; grid-template-columns: auto 1fr; grid-template-areas: "icon text" "go go"; gap: 4px 12px; height: 100%; padding: 16px; border: 1px solid var(--ed-border); border-radius: 12px; background: var(--ed-card); color: inherit; text-decoration: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
.use-case:hover { border-color: var(--ed-primary); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1); }
.use-case__icon { grid-area: icon; display: grid; place-items: center; width: 40px; height: 40px; border-radius: 8px; background: var(--ed-primary-soft); color: var(--ed-primary); }
.use-case__text { grid-area: text; display: flex; flex-direction: column; gap: 2px; }
.use-case__name { font-weight: 700; }
.use-case__desc { font-size: 0.875rem; line-height: 1.25rem; color: var(--ed-muted); }
.use-case__go { grid-area: go; display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; font-size: 0.875rem; font-weight: 600; color: var(--ed-primary); }
@media (min-width: 640px) {
  .empty__hero { padding: 40px; }
  .empty__title { font-size: 1.875rem; line-height: 2.25rem; }
  .empty__cards { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (min-width: 1024px) {
  .empty__cards { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (max-width: 799px) {
  .empty__hero { grid-template-columns: 1fr; }
  .empty__showcase { display: none; }
}
</style>
