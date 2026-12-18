<template>
  <section class="grid gap-8 py-2" :aria-labelledby="titleId" data-test="empty">
    <div
      data-test="empty-banner"
      class="bg-primary/5 border-border grid items-center gap-8 overflow-hidden rounded-2xl border p-6 sm:p-10 md:grid-cols-[minmax(0,1fr)_auto]"
    >
      <div class="grid max-w-md justify-items-start gap-4">
        <h2 :id="titleId" class="text-2xl leading-tight font-bold sm:text-3xl">{{ title }}</h2>
        <p class="text-muted-foreground">{{ lead }}</p>
        <slot name="action" />
      </div>
      <div class="hidden md:block" aria-hidden="true"><slot name="art" /></div>
    </div>

    <template v-if="cards?.length">
      <h3 class="-mb-4 text-base font-bold">{{ cardsTitle }}</h3>
      <ul class="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="c in cards" :key="c.key">
          <router-link
            :to="c.to"
            class="bg-card hover:border-primary focus-visible:ring-ring/50 grid h-full grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl border p-4 transition-shadow outline-none hover:shadow-md focus-visible:ring-[3px]"
            :data-test="`empty-card-${c.key}`"
          >
            <span
              class="bg-primary/10 text-primary grid size-10 place-items-center rounded-lg"
              aria-hidden="true"
            >
              <component :is="c.icon" class="size-5" />
            </span>
            <span class="grid content-start gap-0.5">
              <span class="font-bold">{{ c.title }}</span>
              <span class="text-muted-foreground text-sm">{{ c.text }}</span>
            </span>
            <span
              class="text-primary col-span-2 mt-2 inline-flex items-center gap-1 text-sm font-semibold"
            >
              {{ c.cta ?? 'Get started' }}<ArrowRight class="size-4" />
            </span>
          </router-link>
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
import { ArrowRight } from '@lucide/vue';
import { useId, type Component } from 'vue';
import type { RouteLocationRaw } from 'vue-router';

/**
 * What a list shows before its first item: what the feature is for (a headline, a line, one
 * action and a picture), then cards that start the common ways of using it. The same shape as
 * the Pages list's empty state. Without `cards` and `action` it is just the explanation, for
 * people who can't create anything.
 *
 * One landing for every product screen: Links, QR Codes and Campaigns use this component, and Pages
 * (a separate package, `PagesEmptyState.vue`) repeats these exact sizes: banner radius 16px and
 * padding 24/40px, title 24/30px bold, cards in 1/2/3 columns. Change one, change both.
 */
export interface EmptyCard {
  key: string;
  title: string;
  text: string;
  icon: Component;
  to: RouteLocationRaw;
  cta?: string;
}

defineProps<{ title: string; lead: string; cardsTitle?: string; cards?: EmptyCard[] }>();
const titleId = useId();
</script>
