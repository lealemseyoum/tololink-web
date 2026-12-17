<template>
  <div class="relative grid w-[340px] grid-cols-[minmax(0,1fr)] gap-3 py-2" aria-hidden="true">
    <div class="bg-card rounded-xl border p-3 shadow-sm">
      <div class="text-muted-foreground mb-1 text-[11px] font-semibold tracking-wide uppercase">
        Long link
      </div>
      <div class="text-muted-foreground truncate font-mono text-xs">
        https://www.example.com/blog/2026/coffee-festival?utm_source=facebook&amp;utm_medium=post
      </div>
    </div>
    <div class="text-primary mx-auto grid size-8 place-items-center rounded-full bg-white shadow">
      <ArrowDown class="size-4" />
    </div>
    <div class="bg-card border-primary/40 rounded-xl border-2 p-3 shadow-md">
      <div class="text-primary mb-1 text-[11px] font-semibold tracking-wide uppercase">
        Short link
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-primary text-lg font-bold">tolink.et/coffee</span>
        <span class="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold"
          >1,248 clicks</span
        >
      </div>
      <div class="mt-3 flex h-10 items-end gap-1">
        <span
          v-for="(h, i) in bars"
          :key="i"
          class="bg-primary/60 w-full rounded-sm"
          :style="{ height: `${h}%` }"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowDown } from '@lucide/vue';

// A made-up week of clicks.
const bars = [30, 45, 38, 70, 55, 90, 80];
</script>
