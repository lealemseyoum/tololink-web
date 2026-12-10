<script setup lang="ts">
import { computed } from "vue";
import { linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

interface SocialProps {
  items: { id: string; network: string; url: string }[];
}

const NAMES: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  tiktok: "TikTok",
  x: "X",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
};

const props = defineProps<{ block: Block<SocialProps> }>();
const env = useBlockEnv();
const items = computed(() =>
  props.block.props.items.map((i) => ({ ...i, name: NAMES[i.network] ?? i.network, href: linkHref(env, `${props.block.id}/${i.id}`, i.url) })),
);
</script>

<template>
  <nav class="tp-social-nav" aria-label="Social profiles">
    <ul class="tp-social">
      <li v-for="item in items" :key="item.id">
        <a class="tp-social__link" :class="`tp-social__link--${item.network}`" :href="item.href" rel="noopener">{{ item.name }}</a>
      </li>
    </ul>
  </nav>
</template>
