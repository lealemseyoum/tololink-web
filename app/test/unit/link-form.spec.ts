import { describe, expect, it } from 'vitest';

import type { Link } from '@/api/types';
import {
  emptyForm,
  formFromLink,
  isExpired,
  normalizeDestination,
  toCreateBody,
  toPatch,
} from '@/features/links/form';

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
  utm: { source: 'telegram', medium: null, campaign: null, term: null, content: null },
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
      utm: { source: 'telegram', medium: null, campaign: null, term: null, content: null },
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
      utm: { source: 'telegram', medium: 'social', campaign: null, term: null, content: null },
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
