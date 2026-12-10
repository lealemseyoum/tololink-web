<template>
  <q-page padding>
    <div class="row items-center q-mb-md">
      <div class="text-h5">Pages</div>
      <q-space />
      <div v-if="ctx" class="text-caption text-grey-7 q-mr-md" data-test="pages-usage">
        {{ usageLabel(ctx) }}
      </div>
      <q-btn
        v-if="ctx && !canCreatePage(ctx) && ctx.can_edit"
        outline
        no-caps
        color="primary"
        label="Upgrade for more pages"
        :to="{ name: 'settings-plan' }"
        data-test="pages-upgrade"
      />
    </div>

    <q-banner rounded class="bg-blue-1 q-mb-md" data-test="pages-editor-soon">
      <template #avatar><q-icon name="web" color="primary" /></template>
      Link-in-bio pages, digital business cards and landing pages, published at
      <span class="text-mono">{{ ctx?.base_url ?? 'tolink.et/p/' }}your-name</span>. The page editor
      is on its way.
    </q-banner>

    <q-card v-if="pages.data.value?.length" flat bordered>
      <q-list separator>
        <q-item v-for="page in pages.data.value" :key="page.id" data-test="page-row">
          <q-item-section>
            <q-item-label class="text-weight-medium">{{ page.title }}</q-item-label>
            <q-item-label caption class="text-mono">{{ page.url }}</q-item-label>
          </q-item-section>
          <q-item-section side>
            <q-badge
              outline
              :color="STATE_LABELS[page.state].color"
              :label="STATE_LABELS[page.state].label"
            />
          </q-item-section>
        </q-item>
      </q-list>
    </q-card>
  </q-page>
</template>

<script setup lang="ts">
import { usePages, usePagesContext } from '../queries';
import { STATE_LABELS, canCreatePage, usageLabel } from '../usage';

const { data: ctx } = usePagesContext();
const pages = usePages();
</script>
