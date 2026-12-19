import { describe, expect, it } from 'vitest';

import type { Link } from '@/api/types';
import {
  emptyForm,
  formFromLink,
  isExpired,
  normalizeDestination,
  toCreateBody,
  paramProblem,
  toPatch,
} from '@/features/links/form';

const noUtm = {
  source: null,
  medium: null,
  campaign: null,
  term: null,
  content: null,
  id: null,
  source_platform: null,
  creative_format: null,
  marketing_tactic: null,
};

const link: Link = {
  id: 7,
  short_url: 'https://tolink.et/abc1234',
  domain: 'tolink.et',
  back_half: 'abc1234',
  kind: 'generated',
  destination: 'https://shop.example.et/sale',
  long_url: 'https://shop.example.et/sale?utm_source=telegram',
  title: 'Meskel sale',
  tags: ['promo'],
  utm: { ...noUtm, source: 'telegram' },
  params: {},
  expires_at: null,
  archived: false,
  archived_at: null,
  blocked: false,
  ios_destination: null,
  android_destination: null,
  forward_query: false,
  external_id: null,
  created_by: null,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: null,
};

describe('normalizeDestination', () => {
  it('adds https:// to bare hosts only', () => {
    expect(normalizeDestination(' example.com/a ')).toBe('https://example.com/a');
    expect(normalizeDestination('http://example.com')).toBe('http://example.com');
    expect(normalizeDestination('')).toBe('');
  });
});

describe('toCreateBody', () => {
  it('sends only what was filled in', () => {
    const form = emptyForm();
    form.destination = 'example.com';
    expect(toCreateBody(form)).toEqual({ destination: 'https://example.com' });
  });

  it('sends title, back-half, tags, UTM and expiry', () => {
    const form = emptyForm();
    form.destination = 'https://example.com';
    form.title = ' የመስቀል ቅናሽ ';
    form.backHalf = 'meskel';
    form.tags = ['promo'];
    form.utm.source = 'telegram';
    form.expiresAt = '2030-01-02T03:04';
    const body = toCreateBody(form);
    expect(body).toMatchObject({
      title: 'የመስቀል ቅናሽ',
      back_half: 'meskel',
      tags: ['promo'],
      utm: { ...noUtm, source: 'telegram' },
    });
    expect(body.expires_at).toBe(new Date('2030-01-02T03:04').toISOString());
  });
});

describe('phone destinations and parameter passing', () => {
  it('are sent when set, and cleared with null', () => {
    const form = {
      ...emptyForm(),
      destination: 'a.et',
      iosDestination: 'i.et',
      forwardQuery: true,
    };
    expect(toCreateBody(form)).toEqual({
      destination: 'https://a.et',
      ios_destination: 'https://i.et',
      forward_query: true,
    });
    const saved: Link = { ...link, ios_destination: 'https://i.et', forward_query: true };
    expect(toPatch(formFromLink(saved), saved)).toEqual({});
    const edited = {
      ...formFromLink(saved),
      iosDestination: '',
      androidDestination: 'b.et',
      forwardQuery: false,
    };
    expect(toPatch(edited, saved)).toEqual({
      ios_destination: null,
      android_destination: 'https://b.et',
      forward_query: false,
    });
  });
});

describe('toPatch', () => {
  it('is empty when nothing changed', () => {
    expect(toPatch(formFromLink(link), link)).toEqual({});
  });

  it('sends changed fields, null to clear', () => {
    const form = formFromLink(link);
    form.title = '';
    form.utm.medium = 'social';
    form.expiresAt = '2030-01-02T03:04';
    expect(toPatch(form, link)).toEqual({
      title: null,
      utm: { ...noUtm, source: 'telegram', medium: 'social' },
      expires_at: new Date('2030-01-02T03:04').toISOString(),
    });
  });

  it('never sends the back-half', () => {
    const form = formFromLink(link);
    form.backHalf = 'other';
    expect(toPatch(form, link)).toEqual({});
  });
});

describe('isExpired', () => {
  it('compares with now', () => {
    const now = new Date('2026-12-04T00:00:00Z');
    expect(isExpired({ ...link, expires_at: '2026-12-03T00:00:00Z' }, now)).toBe(true);
    expect(isExpired({ ...link, expires_at: '2026-12-05T00:00:00Z' }, now)).toBe(false);
    expect(isExpired(link, now)).toBe(false);
  });
});

describe('custom parameters', () => {
  const row = (name: string, value = '') => ({ name, value });

  it('are sent by name; without a value as null, without a name not at all', () => {
    const form = emptyForm();
    form.destination = 'https://example.com';
    form.params = [row(' ref ', ' P7 '), row('gclid'), row('')];
    expect(toCreateBody(form).params).toEqual({ ref: 'P7', gclid: null });
  });

  it('are in a patch only when they changed', () => {
    const tagged = { ...link, params: { b: '1', a: null } };
    const form = formFromLink(tagged);
    form.params.reverse();
    expect(toPatch(form, tagged)).toEqual({});
    form.params = [];
    expect(toPatch(form, tagged)).toEqual({ params: {} });
  });

  it('have checked names', () => {
    const rows = [row('ref'), row('utm_Source'), row('a b'), row('REF'), row('', 'x'), row('')];
    const problems = rows.map((_, i) => paramProblem(rows, i));
    expect(problems.map(Boolean)).toEqual([false, true, true, true, true, false]);
    expect(paramProblem([row('items[0].id')], 0)).toBe('');
  });
});
