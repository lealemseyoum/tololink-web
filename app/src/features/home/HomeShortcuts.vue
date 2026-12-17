<template>
  <section class="grid gap-3" aria-labelledby="home-shortcuts" data-test="home-shortcuts">
    <h2 id="home-shortcuts" class="text-base font-bold">Do more with ToloLink</h2>
    <ul class="grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
      <li v-for="c in cards" :key="c.key">
        <router-link
          :to="c.to"
          class="bg-card hover:border-primary focus-visible:ring-ring/50 grid h-full grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl border p-4 transition-shadow outline-none hover:shadow-md focus-visible:ring-[3px]"
          :data-test="`shortcut-${c.key}`"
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
        </router-link>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { FileText, FileUp, Link2, QrCode } from '@lucide/vue';

const cards = [
  {
    key: 'link',
    title: 'Create a link',
    text: 'Short, memorable, trackable.',
    icon: Link2,
    to: { name: 'link-create' },
  },
  {
    key: 'qr',
    title: 'Make a QR code',
    text: 'For menus, posters and flyers.',
    icon: QrCode,
    to: { name: 'qr-create' },
  },
  {
    key: 'page',
    title: 'Build a Page',
    text: 'One link for everything you share.',
    icon: FileText,
    to: { name: 'pages-list' },
  },
  {
    key: 'import',
    title: 'Import links',
    text: 'Bring a list in from a CSV file.',
    icon: FileUp,
    to: { name: 'links-import' },
  },
];
</script>
