<script setup lang="ts">
import { computed } from "vue";
import { headingLevel, imageAttrs, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface ProfileProps {
  name: string;
  job_title?: string;
  company?: string;
  bio?: string;
  avatar_asset_id?: string | null;
}

const props = defineProps<{ block: Block<ProfileProps> }>();
const env = useBlockEnv();
const avatar = computed(() => imageAttrs(env, props.block.props.avatar_asset_id, 96));
const level = computed(() => headingLevel(env, props.block.id, 1));
const layout = computed(() => props.block.responsive?.wide?.layout === "side_by_side" ? "side-by-side" : "stacked");
</script>

<template>
  <header class="tp-profile" :class="`tp-profile--wide-${layout}`">
    <img v-if="avatar" class="tp-profile__avatar" :src="avatar.src" :srcset="avatar.srcset" :sizes="avatar.srcset ? '96px' : undefined" alt="" width="96" height="96" />
    <!-- Editor and picker previews only: tells the author a photo goes here. Never on a published page. -->
    <span v-else-if="env.mode === 'preview'" class="tp-profile__avatar tp-profile__avatar--empty" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="3.6" /><path d="M4.5 20c.8-3.9 3.7-6 7.5-6s6.7 2.1 7.5 6" /></svg>
    </span>
    <div class="tp-profile__text">
      <component :is="`h${level}`" class="tp-profile__name">{{ block.props.name }}</component>
      <p v-if="block.props.job_title || block.props.company" class="tp-profile__role">
        {{ [block.props.job_title, block.props.company].filter(Boolean).join(" · ") }}
      </p>
      <p v-if="block.props.bio" class="tp-profile__bio">{{ block.props.bio }}</p>
    </div>
  </header>
</template>
