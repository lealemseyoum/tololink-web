<template>
  <div class="bg-card relative rotate-3 rounded-2xl border p-4 shadow-lg" aria-hidden="true">
    <svg viewBox="0 0 25 25" class="text-primary size-44" shape-rendering="crispEdges">
      <path :d="path" fill="currentColor" />
    </svg>
    <div
      class="text-muted-foreground mt-2 text-center text-xs font-semibold tracking-wide uppercase"
    >
      Scan me
    </div>
  </div>
</template>

<script setup lang="ts">
// A decorative QR-like picture (not a real code): three corner markers and a fixed pattern of modules.
const N = 25;
const cells = new Set<string>();
const marker = (x: number, y: number) => {
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 7; j++) {
      const edge = i === 0 || j === 0 || i === 6 || j === 6;
      const core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
      if (edge || core) cells.add(`${x + i},${y + j}`);
    }
};
marker(0, 0);
marker(N - 7, 0);
marker(0, N - 7);
const inMarker = (x: number, y: number) =>
  (x < 8 && y < 8) || (x >= N - 8 && y < 8) || (x < 8 && y >= N - 8);
let seed = 7;
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    if (!inMarker(x, y) && seed % 100 < 46) cells.add(`${x},${y}`);
  }
const path = [...cells]
  .map((c) => {
    const [x, y] = c.split(',').map(Number);
    return `M${x},${y}h1v1h-1z`;
  })
  .join('');
</script>
