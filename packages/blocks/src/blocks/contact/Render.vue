<script setup lang="ts">
import { computed } from "vue";
import { linkHref, telHref, useBlockEnv } from "../../context";
import type { Block } from "../../types";

interface ContactProps {
  phone?: string;
  office_phone?: string;
  email?: string;
  website?: string;
  address?: string;
}

const props = defineProps<{ block: Block<ContactProps> }>();
const env = useBlockEnv();
const website = computed(() =>
  props.block.props.website ? linkHref(env, `${props.block.id}/website`, props.block.props.website) : undefined,
);
const websiteLabel = computed(() => props.block.props.website?.replace(/^https?:\/\//, "").replace(/\/$/, ""));
</script>

<template>
  <address class="tp-contact-card">
    <ul class="tp-contact">
      <li v-if="block.props.phone">
        <a :href="telHref(block.props.phone)" data-track="phone" :data-key="`${block.id}/phone`">
          <span class="tp-contact__label">Mobile</span>{{ block.props.phone }}
        </a>
      </li>
      <li v-if="block.props.office_phone">
        <a :href="telHref(block.props.office_phone)" data-track="phone" :data-key="`${block.id}/office_phone`">
          <span class="tp-contact__label">Office</span>{{ block.props.office_phone }}
        </a>
      </li>
      <li v-if="block.props.email">
        <a :href="`mailto:${block.props.email}`" data-track="email" :data-key="`${block.id}/email`">
          <span class="tp-contact__label">Email</span>{{ block.props.email }}
        </a>
      </li>
      <li v-if="website">
        <a :href="website" rel="noopener"><span class="tp-contact__label">Website</span>{{ websiteLabel }}</a>
      </li>
      <li v-if="block.props.address">
        <span class="tp-contact__item"><span class="tp-contact__label">Address</span>{{ block.props.address }}</span>
      </li>
    </ul>
  </address>
</template>
