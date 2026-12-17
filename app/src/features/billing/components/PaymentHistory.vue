<template>
  <Card class="py-0 shadow-none" data-test="payments">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Date</TableHead>
          <TableHead>Plan</TableHead>
          <TableHead class="text-right">Amount</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Plan until</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow v-if="payments.isLoading.value">
          <TableCell colspan="5"><Skeleton class="h-4 w-full" /></TableCell>
        </TableRow>
        <TableRow v-else-if="!(payments.data.value ?? []).length">
          <TableCell colspan="5" class="text-muted-foreground" data-test="no-payments">
            No payments yet.
          </TableCell>
        </TableRow>
        <TableRow v-for="p in payments.data.value ?? []" :key="p.id" data-test="payment">
          <TableCell>{{ formatDate(p.created_at) }}</TableCell>
          <TableCell> {{ planName(p.plan) }}, 1 {{ p.billing_period }} </TableCell>
          <TableCell class="text-right">{{ formatPrice(p.amount_minor, p.currency) }}</TableCell>
          <TableCell>
            <Badge :variant="STATUS[p.status].variant" data-test="payment-status">
              {{ STATUS[p.status].label }}
            </Badge>
          </TableCell>
          <TableCell>{{ p.status === 'paid' ? formatDate(p.period_end) : '' }}</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  </Card>
</template>

<script setup lang="ts">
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
import type { Payment } from '@/api/types';

import { formatDate, formatPrice } from '../format';
import { usePayments, usePlans } from '../queries';

const payments = usePayments();
const plans = usePlans();
const planName = (code: string) => plans.data.value?.find((p) => p.code === code)?.name ?? code;

const STATUS: Record<
  Payment['status'],
  { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }
> = {
  paid: { label: 'Paid', variant: 'default' },
  pending: { label: 'Waiting', variant: 'secondary' },
  failed: { label: 'Failed', variant: 'outline' },
  review: { label: 'Needs a look', variant: 'destructive' },
};
</script>
