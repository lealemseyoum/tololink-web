<template>
  <div>
    <div class="mb-2 flex items-center">
      <h2 class="flex-1 text-lg font-medium">Signed-in devices</h2>
      <LoadingButton
        v-if="others > 0"
        variant="outline"
        :loading="mutations.signOutOthers.isPending.value"
        data-test="sign-out-others"
        @click="signOutOthers"
      >
        <LogOut /> Sign out all other devices
      </LoadingButton>
    </div>
    <Alert v-if="sessions.isError.value" variant="destructive">
      <AlertDescription>{{ errorMessage(sessions.error.value) }}</AlertDescription>
    </Alert>
    <Card v-else class="gap-0 divide-y py-0 shadow-none">
      <div v-if="sessions.isLoading.value" class="p-4"><Skeleton class="h-4 w-full" /></div>
      <div
        v-for="s in sessions.data.value ?? []"
        :key="s.id"
        class="flex items-center gap-3 p-4"
        data-test="session"
      >
        <Laptop v-if="s.current" class="text-muted-foreground size-5" />
        <MonitorSmartphone v-else class="text-muted-foreground size-5" />
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            {{ describeUserAgent(s.user_agent) }}
            <Badge v-if="s.current" class="bg-success text-white">This device</Badge>
            <Badge v-if="s.aal >= 2" variant="outline">2-step</Badge>
          </div>
          <div class="text-muted-foreground text-xs">
            Signed in {{ formatDateTime(s.created_at) }}<span v-if="s.ip"> from {{ s.ip }}</span> ·
            last active
            {{ formatDateTime(s.last_seen_at) }}
          </div>
        </div>
        <Button
          v-if="!s.current"
          variant="ghost"
          class="text-destructive"
          data-test="revoke-session"
          @click="revoke(s.id)"
        >
          Sign out
        </Button>
      </div>
    </Card>
  </div>
</template>

<script setup lang="ts">
import { Laptop, LogOut, MonitorSmartphone } from '@lucide/vue';

import LoadingButton from '@/components/LoadingButton.vue';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { notify } from '@/lib/dialogs';
import { computed } from 'vue';

import { errorMessage } from '@/api/errors';
import { formatDateTime } from '@/shared/format';
import { describeUserAgent } from '@/shared/userAgent';

import { useSessionMutations, useSessions } from '../queries';

const sessions = useSessions();
const mutations = useSessionMutations();
const others = computed(() => (sessions.data.value ?? []).filter((s) => !s.current).length);

async function revoke(id: string) {
  try {
    await mutations.revoke.mutateAsync(id);
    notify({ message: 'Device signed out' });
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}

async function signOutOthers() {
  try {
    await mutations.signOutOthers.mutateAsync();
    notify({ message: 'Other devices signed out' });
  } catch (err) {
    notify({ type: 'negative', message: errorMessage(err) });
  }
}
</script>
