<template>
  <Card class="shadow-none" data-test="your-data">
    <CardContent class="grid gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="font-medium">Download your data</div>
          <p class="text-muted-foreground text-sm">
            Your account, sessions, workspaces and billing, plus the links, QR codes, pages and
            campaigns you created, as a JSON file.
          </p>
        </div>
        <LoadingButton
          variant="outline"
          :loading="download.isPending.value"
          data-test="download-data"
          @click="onDownload"
        >
          Download
        </LoadingButton>
      </div>
      <Separator />
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div class="font-medium">Delete your account</div>
          <p class="text-muted-foreground text-sm">
            Erases your sign-in and personal details. What you created stays with its workspace.
            Invoices, payments and the security log are kept as the law and security require. If you
            are the owner of a workspace, transfer ownership first.
          </p>
        </div>
        <Button variant="destructive" data-test="delete-account" @click="onDelete">Delete…</Button>
      </div>
    </CardContent>
  </Card>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';

import LoadingButton from '@/components/LoadingButton.vue';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { confirmDialog, notify } from '@/lib/dialogs';

import { errorMessage } from '@/api/errors';
import { isStepUp } from '@/features/auth/reauth';

import { DELETE_PHRASE } from '../api';
import { useDeleteAccount, useDownloadMyData } from '../queries';

const router = useRouter();
const download = useDownloadMyData();
const erase = useDeleteAccount();

function fail(err: unknown) {
  if (!isStepUp(err)) notify({ type: 'negative', message: errorMessage(err) });
}

async function onDownload() {
  try {
    await download.mutateAsync();
  } catch (err) {
    fail(err);
  }
}

function onDelete() {
  confirmDialog({
    title: 'Delete your account',
    message: `This cannot be undone. Type "${DELETE_PHRASE}" to confirm.`,
    prompt: { model: '', type: 'text' },
    ok: { label: 'Delete my account', destructive: true },
    persistent: true,
  }).onOk(
    (typed: string) =>
      void (async () => {
        if (typed.trim() !== DELETE_PHRASE) {
          notify({ type: 'negative', message: `Type "${DELETE_PHRASE}" exactly to delete.` });
          return;
        }
        try {
          await erase.mutateAsync();
          await router.replace({ name: 'sign-in' });
          notify({ message: 'Your account was deleted.' });
        } catch (err) {
          fail(err);
        }
      })(),
  );
}
</script>
