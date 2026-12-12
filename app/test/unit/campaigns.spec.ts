import { describe, expect, it } from 'vitest';

import type { Campaign } from '@/api/types';
import { formatCtr, plural } from '@/features/campaigns/display';
import {
  campaignFormError,
  campaignStatus,
  dateRange,
  emptyCampaignForm,
  formFromCampaign,
  localToday,
  pageRows,
  pageTotals,
  toCampaignBody,
  toCampaignPatch,
} from '@/features/campaigns/form';

const campaign = (fields: Partial<Campaign> = {}): Campaign => ({
  id: 'c1',
  name: 'Meskel sale',
  description: null,
  starts_on: null,
  ends_on: null,
  link_count: 0,
  page_count: 0,
  created_by: null,
  created_at: null,
  updated_at: null,
  ...fields,
});

describe('campaign form', () => {
  it('needs a name and dates in order', () => {
    expect(campaignFormError(emptyCampaignForm())).toBe('Give the campaign a name.');
    expect(campaignFormError({ ...emptyCampaignForm(), name: '   ' })).toBe(
      'Give the campaign a name.',
    );
    expect(campaignFormError({ ...emptyCampaignForm(), name: 'x'.repeat(256) })).toMatch(/255/);
    const dates = { ...emptyCampaignForm(), name: 'Timket', startsOn: '2027-01-19' };
    expect(campaignFormError({ ...dates, endsOn: '2027-01-18' })).toBe(
      'The end date is before the start.',
    );
    expect(campaignFormError({ ...dates, endsOn: '2027-01-19' })).toBeNull();
    expect(campaignFormError({ ...emptyCampaignForm(), name: 'መስቀል' })).toBeNull();
  });

  it('builds a create body with empty fields as null', () => {
    expect(
      toCampaignBody({ name: ' Meskel ', description: ' ', startsOn: '', endsOn: '' }),
    ).toEqual({ name: 'Meskel', description: null, starts_on: null, ends_on: null });
  });

  it('patches only what changed, and clears with null', () => {
    const before = campaign({ description: 'Old', starts_on: '2027-09-20' });
    const form = formFromCampaign(before);
    expect(toCampaignPatch(before, form)).toEqual({});
    expect(toCampaignPatch(before, { ...form, description: '', endsOn: '2027-09-30' })).toEqual({
      description: null,
      ends_on: '2027-09-30',
    });
    expect(toCampaignPatch(before, { ...form, name: 'Meskel 2027', startsOn: '' })).toEqual({
      name: 'Meskel 2027',
      starts_on: null,
    });
  });
});

describe('campaign status and dates', () => {
  it('is scheduled, active or ended by its dates', () => {
    const c = campaign({ starts_on: '2027-09-20', ends_on: '2027-09-30' });
    expect(campaignStatus(c, '2027-09-19')).toBe('scheduled');
    expect(campaignStatus(c, '2027-09-20')).toBe('active');
    expect(campaignStatus(c, '2027-09-30')).toBe('active');
    expect(campaignStatus(c, '2027-10-01')).toBe('ended');
    expect(campaignStatus(campaign(), '2027-10-01')).toBe('active');
  });

  it('describes the date range', () => {
    expect(dateRange(campaign())).toBe('No dates');
    expect(dateRange(campaign({ starts_on: '2027-09-20' }))).toBe('From 20 Sep 2027');
    expect(dateRange(campaign({ ends_on: '2027-09-30' }))).toBe('Until 30 Sep 2027');
    expect(dateRange(campaign({ starts_on: '2027-09-20', ends_on: '2027-09-30' }))).toBe(
      '20 Sep 2027 to 30 Sep 2027',
    );
  });

  it('gives the local day', () => {
    expect(localToday(new Date(2027, 0, 5, 23, 30))).toBe('2027-01-05');
  });
});

describe('campaign report helpers', () => {
  it('reads the pages part of the report', () => {
    expect(pageRows(undefined)).toEqual([]);
    expect(pageTotals({ meta: {} })).toBeNull();
    const row = { value: 'p1', title: 'Abebe', url: 'u', published: true, views: 3 };
    expect(pageRows({ sections: { pages: [row] } })).toEqual([row]);
    expect(pageTotals({ meta: { pages: { count: 1, views: 3, ctr: 50 } } })?.ctr).toBe(50);
  });

  it('formats counts and click-through', () => {
    expect(plural(1, 'link')).toBe('1 link');
    expect(plural(0, 'page')).toBe('0 pages');
    expect(formatCtr(null)).toBe('–');
    expect(formatCtr(12.5)).toBe('12.5%');
  });
});
