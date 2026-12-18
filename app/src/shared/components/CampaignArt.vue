<template>
  <div class="relative grid w-[340px] gap-3 py-2" aria-hidden="true">
    <div class="bg-card border-primary/40 rounded-xl border-2 p-3 shadow-md">
      <div class="text-primary mb-1 text-[11px] font-semibold tracking-wide uppercase">
        Campaign
      </div>
      <div class="flex items-center justify-between gap-2">
        <span class="text-lg font-bold">Meskel sale</span>
        <span class="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold"
          >Active</span
        >
      </div>
      <div class="text-muted-foreground text-xs">Sep 20 – Oct 10</div>
      <div class="mt-3 flex gap-1.5">
        <span
          v-for="c in chips"
          :key="c.label"
          class="bg-muted inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs"
        >
          <component :is="c.icon" class="size-3" />{{ c.label }}
        </span>
      </div>
    </div>
    <div class="bg-card rounded-xl border p-3 shadow-sm">
      <div class="text-muted-foreground mb-1 flex justify-between text-[11px] font-semibold">
        <span class="tracking-wide uppercase">Together</span>
        <span>3,420 engagements</span>
      </div>
      <div class="flex h-12 items-end gap-1">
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
import { Globe, Link2, QrCode } from '@lucide/vue';

// A decorative picture (not real data): one campaign that groups a link, a QR code and a page.
const chips = [
  { label: '2 links', icon: Link2 },
  { label: '1 QR code', icon: QrCode },
  { label: '1 page', icon: Globe },
];
const bars = [28, 40, 34, 58, 46, 72, 90, 64, 52, 38];
</script>
