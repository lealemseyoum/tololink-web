<template>
  <div class="bg-muted flex min-h-svh flex-col items-center justify-center p-4 text-center">
    <div class="text-primary text-6xl font-bold">404</div>
    <div class="text-muted-foreground mt-2 text-xl">We could not find that page.</div>
    <Button as-child class="mt-6"><router-link to="/">Go to the dashboard</router-link></Button>
  </div>
</template>

<script setup lang="ts">
import { Button } from '@/components/ui/button';
</script>
