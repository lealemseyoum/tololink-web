<template>
  <div class="flex flex-wrap items-end gap-2">
    <ButtonToggle
      :model-value="model.period"
      :options="periodOptions"
      data-test="period"
      @update:model-value="setPeriod"
    />
    <Popover v-if="model.period === 'custom'">
      <PopoverTrigger as-child>
        <Button variant="outline" class="min-w-55 justify-between font-normal" aria-label="Dates">
          <span>{{ rangeText || 'Dates' }}</span>
          <CalendarIcon class="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0" align="start">
        <RangeCalendar :model-value="range" :max-value="maxDay" @update:model-value="setRange" />
      </PopoverContent>
    </Popover>
    <Select
      :model-value="model.channel ?? ALL"
      @update:model-value="
        update({ channel: $event === ALL ? null : ($event as ReportFilters['channel']) })
      "
    >
      <SelectTrigger class="min-w-37.5" aria-label="Source">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem v-for="o in channelOptions" :key="o.value ?? ALL" :value="o.value ?? ALL">{{
          o.label
        }}</SelectItem>
      </SelectContent>
    </Select>
    <Select
      :model-value="model.deviceType ?? ALL"
      @update:model-value="
        update({ deviceType: $event === ALL ? null : ($event as ReportFilters['deviceType']) })
      "
    >
      <SelectTrigger class="min-w-32.5" aria-label="Device">
        <SelectValue placeholder="Device" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem :value="ALL">Any device</SelectItem>
        <SelectItem v-for="o in deviceOptions" :key="o.value" :value="o.value">{{
          o.label
        }}</SelectItem>
      </SelectContent>
    </Select>
    <SearchInput
      :model-value="model.tag ?? ''"
      :debounce="400"
      class="w-35"
      placeholder="Tag"
      aria-label="Tag"
      maxlength="50"
      @update:model-value="update({ tag: (($event as string | null) ?? '').trim() || null })"
    />
    <label class="flex items-center gap-2 text-sm">
      <Switch
        :model-value="model.includeBots"
        @update:model-value="update({ includeBots: $event })"
      />
      Include bots
    </label>
    <div class="flex basis-full flex-wrap gap-1">
      <Badge v-if="model.linkId" variant="secondary" class="gap-1" data-test="link-scope">
        <LinkIcon class="size-3" />
        {{ linkLabel ?? `Link #${model.linkId}` }}
        <button type="button" aria-label="Remove link filter" @click="update({ linkId: null })">
          <X class="size-3" />
        </button>
      </Badge>
      <Badge v-if="model.country" variant="secondary" class="gap-1">
        <Globe class="size-3" />
        {{ countryName(model.country) }}
        <button type="button" aria-label="Remove country filter" @click="update({ country: null })">
          <X class="size-3" />
        </button>
      </Badge>
      <Badge v-if="model.campaignId" variant="secondary" class="gap-1">
        <Megaphone class="size-3" />
        Campaign
        <button
          type="button"
          aria-label="Remove campaign filter"
          @click="update({ campaignId: null })"
        >
          <X class="size-3" />
        </button>
      </Badge>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Calendar as CalendarIcon, Globe, Link as LinkIcon, Megaphone, X } from '@lucide/vue';
import { getLocalTimeZone, parseDate, today } from '@internationalized/date';

import ButtonToggle from '@/components/ButtonToggle.vue';
import SearchInput from '@/components/SearchInput.vue';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { RangeCalendar } from '@/components/ui/range-calendar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { computed } from 'vue';

import type { Period, ReportFilters } from '../filters';
import { countryName } from '../rows';

const model = defineModel<ReportFilters>({ required: true });
defineProps<{ linkLabel?: string | null }>();

const periodOptions = [
  { label: 'Today', value: 'today' },
  { label: '7 days', value: '7d' },
  { label: '30 days', value: '30d' },
  { label: '90 days', value: '90d' },
  { label: 'Custom', value: 'custom' },
];
const channelOptions = [
  { label: 'Clicks + scans', value: null },
  { label: 'Clicks only', value: 'click' },
  { label: 'QR scans only', value: 'scan' },
];
const deviceOptions = [
  { label: 'Mobile', value: 'mobile' },
  { label: 'Desktop', value: 'desktop' },
  { label: 'Tablet', value: 'tablet' },
  { label: 'Other', value: 'other' },
];

function update(patch: Partial<ReportFilters>) {
  model.value = { ...model.value, ...patch };
}

function isoDay(d: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function setPeriod(period: string) {
  setPeriodValue(period as Period);
}
function setPeriodValue(period: Period) {
  if (period !== 'custom') return update({ period, start: null, end: null });
  const end = new Date();
  const start = new Date(end.getTime() - 13 * 86_400_000);
  update({
    period,
    start: model.value.start ?? isoDay(start),
    end: model.value.end ?? isoDay(end),
  });
}

const ALL = '__all__';
const range = computed(() =>
  model.value.start && model.value.end
    ? { start: parseDate(model.value.start), end: parseDate(model.value.end) }
    : undefined,
);
const maxDay = today(getLocalTimeZone());
const rangeText = computed(() =>
  model.value.start ? `${model.value.start} – ${model.value.end}` : '',
);

function setRange(value: { start?: { toString(): string }; end?: { toString(): string } } | null) {
  if (!value?.start || !value.end) return;
  update({ start: value.start.toString(), end: value.end.toString() });
}
</script>
