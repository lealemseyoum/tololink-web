<template>
  <q-page padding>
    <div class="text-h5 q-mb-xs" data-test="workspace-name">{{ workspace?.name }}</div>
    <div class="text-body2 text-grey-7 q-mb-lg">
      Your role: <span data-test="workspace-role">{{ role ? ROLE_LABELS[role] : '' }}</span>
    </div>

    <div class="row q-col-gutter-md">
      <div class="col-12 col-md-8">
        <q-card flat bordered>
          <q-card-section>
            <div class="text-subtitle1 q-mb-sm">Get started</div>
            <div class="row q-gutter-sm">
              <q-btn
                unelevated
                color="primary"
                icon="link"
                label="Create a link"
                :to="{ name: 'links' }"
                no-caps
              />
              <q-btn
                outline
                color="primary"
                icon="qr_code_2"
                label="Create a QR code"
                :to="{ name: 'qr-codes' }"
                no-caps
              />
              <q-btn
                outline
                color="primary"
                icon="insights"
                label="View analytics"
                :to="{ name: 'analytics' }"
                no-caps
              />
            </div>
          </q-card-section>
        </q-card>
      </div>
      <div class="col-12 col-md-4">
        <PlanSummary />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import PlanSummary from '@/features/billing/components/PlanSummary.vue';
import { useCurrentWorkspace } from '@/features/workspaces/queries';
import { ROLE_LABELS } from '@/features/workspaces/roles';

const { workspace, role } = useCurrentWorkspace();
</script>
