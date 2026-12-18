<template>
  <Card class="py-0 shadow-none" data-test="payments">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>For</TableHead>
          <TableHead class="text-right">Amount</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Paid on</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-if="invoices.isLoading.value">
          <TableCell colspan="5"><Skeleton class="h-4 w-full" /></TableCell>
        </TableRow>
        <TableRow v-else-if="!shown.length">
          <TableCell colspan="5" class="text-muted-foreground" data-test="no-payments">
            No payments yet.
          </TableCell>
        </TableRow>
        <TableRow v-for="i in shown" :key="i.id" data-test="payment">
          <TableCell>{{ formatDate(i.created_at) }}</TableCell>
          <TableCell>{{ i.lines.map((l) => l.description).join(', ') }}</TableCell>
          <TableCell class="text-right">{{ formatPrice(i.amount, i.currency) }}</TableCell>
          <TableCell>
            <Badge :variant="statusOf(i).variant" data-test="payment-status">
              {{ statusOf(i).label }}
            </Badge>
          </TableCell>
          <TableCell>{{ i.status === 'paid' ? formatDate(i.paid_at) : '' }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Invoice } from '@/api/types';

import { formatDate, formatPrice } from '../format';
import { useInvoices } from '../queries';

const invoices = useInvoices();
/** Replaced invoices ("void") were never asked of the customer; they are not worth showing. */
const shown = computed(() => (invoices.data.value ?? []).filter((i) => i.status !== 'void'));

type Variant = 'default' | 'secondary' | 'destructive' | 'outline';
function statusOf(i: Invoice): { label: string; variant: Variant } {
  return i.status === 'paid'
    ? { label: 'Paid', variant: 'default' }
    : { label: 'Waiting', variant: 'secondary' };
}
</script>
