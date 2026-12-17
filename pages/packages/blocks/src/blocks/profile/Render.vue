<script setup lang="ts">
import { computed } from "vue";
import { headingLevel, imageAttrs, imageLoading, useBlockEnv } from "../../context";
import type { Block } from "../../types";

export interface ProfileProps {
  name: string;
  job_title?: string;
  company?: string;
  bio?: string;
  avatar_asset_id?: string | null;
  cover_asset_id?: string | null;
}

const props = defineProps<{ block: Block<ProfileProps> }>();
const env = useBlockEnv();
const avatar = computed(() => imageAttrs(env, props.block.props.avatar_asset_id, 96));
const cover = computed(() => imageAttrs(env, props.block.props.cover_asset_id, env.pageWidth));
const level = computed(() => headingLevel(env, props.block.id, 1));
const layout = computed(() => props.block.responsive?.wide?.layout === "side_by_side" ? "side-by-side" : "stacked");
</script>

<template>
  <header class="tp-profile" :class="[`tp-profile--wide-${layout}`, cover ? 'tp-profile--with-cover' : '']">
    <img v-if="cover" class="tp-profile__cover" v-bind="{ ...cover, ...imageLoading(env, block.id) }" alt="" decoding="async" />
    <img v-if="avatar" class="tp-profile__avatar" :src="avatar.src" :srcset="avatar.srcset" :sizes="avatar.srcset ? '96px' : undefined" alt="" width="96" height="96" />
    <!-- Editor and picker previews only: tells the author a photo goes here. Never on a published page. -->
    <span v-else-if="env.mode === 'preview'" class="tp-profile__avatar tp-profile__avatar--sample" aria-hidden="true">
      <svg viewBox="0 0 96 96" width="96" height="96">
        <circle cx="48" cy="48" r="48" fill="currentColor" opacity=".16" />
        <path d="M14 82c3-17 16-26 34-26s31 9 34 26a48 48 0 0 1-68 0Z" fill="currentColor" opacity=".55" />
        <circle cx="48" cy="38" r="15" fill="currentColor" opacity=".8" />
      </svg>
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
