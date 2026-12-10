<script setup lang="ts">
import { computed } from "vue";
import { linkHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

/**
 * The Telegram and WhatsApp buttons: a full-width .tp-button with the app's mark, in the
 * app's colour (style colour=brand, the default) or the page's own button style (theme).
 * `url` is the block's t.me / wa.me address from core; the host's short link replaces it
 * like any other outbound link (key = block id). A share button without its own URL shares
 * the page itself, so its address is built here from the page's URL.
 */
const props = defineProps<{ block: Block<{ label: string; action: string; share_url?: string }>; app: "telegram" | "whatsapp"; url: (pageUrl?: string) => string | null }>();
const env = useBlockEnv();
const sharesPage = computed(() => props.block.props.action === "share" && !props.block.props.share_url);
const href = computed(() => {
  const url = props.url(env.url);
  if (!url) return undefined;
  return sharesPage.value ? url : linkHref(env, props.block.id, url);
});
const brand = computed(() => (props.block.style?.["colour"] ?? "brand") === "brand");
</script>

<template>
  <a
    v-if="href"
    class="tp-button tp-button--app"
    :class="brand ? `tp-button--${app}` : ''"
    :href="href"
    rel="noopener"
    v-bind="sharesPage ? { 'data-track': 'share', 'data-key': block.id } : {}"
  >
    <svg class="tp-button__icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
      <path
        v-if="app === 'telegram'"
        fill="currentColor"
        d="M21.2 3.3 2.9 10.4c-1.2.5-1.2 1.2 0 1.6l4.7 1.5 1.8 5.6c.2.6.4.8.9.8.4 0 .6-.2.9-.4l2.2-2.1 4.6 3.4c.8.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.6-1.1ZM9.6 14l8.2-7.4c.4-.3-.1-.5-.6-.2L7.3 13l.9 3.4.4-2.4Z"
      />
      <path
        v-else
        fill="currentColor"
        d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3 1 2.5c.1.2 1.7 2.6 4.1 3.6 1.5.7 2.1.7 2.9.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"
      />
    </svg>
    <span>{{ block.props.label }}</span>
  </a>
</template>
