<script setup lang="ts">
import { computed } from "vue";
import { assetUrl, useBlockEnv } from "../../context";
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
const avatar = computed(() => assetUrl(env, props.block.props.avatar_asset_id));
const layout = computed(() => props.block.responsive?.wide?.layout === "side_by_side" ? "side-by-side" : "stacked");
</script>

<template>
  <header class="tp-profile" :class="`tp-profile--wide-${layout}`">
    <img v-if="avatar" class="tp-profile__avatar" :src="avatar" alt="" width="96" height="96" />
    <div class="tp-profile__text">
      <h1 class="tp-profile__name">{{ block.props.name }}</h1>
      <p v-if="block.props.job_title || block.props.company" class="tp-profile__role">
        {{ [block.props.job_title, block.props.company].filter(Boolean).join(" · ") }}
      </p>
      <p v-if="block.props.bio" class="tp-profile__bio">{{ block.props.bio }}</p>
    </div>
  </header>
</template>
