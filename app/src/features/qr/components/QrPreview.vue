<template>
  <figure class="qr-preview q-ma-none" data-test="qr-preview">
    <svg
      :viewBox="`0 0 ${N + 8} ${N + 8}`"
      :width="size"
      :height="size"
      role="img"
      aria-label="Preview of the code's colours"
      shape-rendering="crispEdges"
    >
      <rect width="100%" height="100%" :fill="light" />
      <path :d="path" :fill="dark" transform="translate(4 4)" />
    </svg>
    <figcaption class="text-caption text-grey-7 text-center q-mt-xs">
      Preview of the colours. The real pattern is drawn when you create the code.
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(defineProps<{ dark: string; light: string; size?: number }>(), {
  size: 200,
});

const N = 25;
const HEX = /^#[0-9a-f]{6}$/i;
const dark = computed(() => (HEX.test(props.dark) ? props.dark : '#000000'));
const light = computed(() => (HEX.test(props.light) ? props.light : '#ffffff'));

/** A fixed QR-like pattern: three finder squares and pseudo-random modules. */
const path = (() => {
  const on = (x: number, y: number) => {
    const finder = (fx: number, fy: number) => {
      const dx = x - fx;
      const dy = y - fy;
      if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null;
      const ring = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      return ring !== 2;
    };
    for (const [fx, fy] of [
      [0, 0],
      [N - 7, 0],
      [0, N - 7],
    ] as const) {
      const f = finder(fx, fy);
      if (f !== null) return f;
      if (x >= fx - 1 && x <= fx + 7 && y >= fy - 1 && y <= fy + 7) return false;
    }
    return ((x * 7 + y * 13 + x * y * 3) % 5) % 2 === 0;
  };
  let d = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (on(x, y)) d += `M${x} ${y}h1v1h-1z`;
  return d;
})();
</script>
