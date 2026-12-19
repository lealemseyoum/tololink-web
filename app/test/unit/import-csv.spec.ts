import { describe, expect, it, vi } from 'vitest';

import type { BulkItem } from '@/api/types';
import {
  backHalfOf,
  importBody,
  parseCsv,
  readImport,
  resultsCsv,
  runImport,
  type ImportRow,
} from '@/features/links/importCsv';

describe('parseCsv', () => {
  it('reads quoted fields, doubled quotes, CRLF and a BOM', () => {
    const text = '﻿a,b\r\n"x, y","say ""hi"""\r\n\r\nlast,\n';
    expect(parseCsv(text)).toEqual([
      ['a', 'b'],
      ['x, y', 'say "hi"'],
      ['last', ''],
    ]);
  });

  it('keeps line breaks inside quotes', () => {
    expect(parseCsv('t\n"one\ntwo"')).toEqual([['t'], ['one\ntwo']]);
  });
});

describe('backHalfOf', () => {
  it('takes the path of a short link', () => {
    expect(backHalfOf('https://bit.ly/meskel-sale')).toBe('meskel-sale');
    expect(backHalfOf('bit.ly/abc123?x=1')).toBe('abc123');
    expect(backHalfOf('bit.ly/')).toBe('');
    expect(backHalfOf('bit.ly/a/b')).toBe('');
    expect(backHalfOf('')).toBe('');
  });
});

describe('readImport', () => {
  it('finds columns by name, whatever their order and case', () => {
    const csv = [
      'Title,Link,Long URL,Created,Tags',
      'Menu,https://bit.ly/menu,https://cafe.example.et/menu,2026-01-01,"food, cafe"',
      'No url,https://bit.ly/x,,2026-01-01,',
      'የመስቀል ቅናሽ,,shop.example.et/meskel,2026-01-02,holiday;holiday',
    ].join('\n');
    const parsed = readImport(csv);
    expect(parsed.error).toBeNull();
    expect(parsed.skipped).toEqual([{ line: 3, reason: 'No long URL' }]);
    expect(parsed.rows).toEqual([
      {
        line: 2,
        destination: 'https://cafe.example.et/menu',
        title: 'Menu',
        backHalf: 'menu',
        tags: ['food', 'cafe'],
        externalId: '',
        ios: '',
        android: '',
        utm: {},
        params: {},
      },
      {
        line: 4,
        destination: 'shop.example.et/meskel',
        title: 'የመስቀል ቅናሽ',
        backHalf: '',
        tags: ['holiday'],
        externalId: '',
        ios: '',
        android: '',
        utm: {},
        params: {},
      },
    ]);
  });

  it('reads UTM fields and custom parameters; empty cells add nothing', () => {
    const csv =
      'long_url,UTM Source,utm_source_platform,param:Partner_ID,Param: ref\na.et,sms,,K9,\nb.et,,,,p7';
    const { rows } = readImport(csv);
    expect(rows.map((r) => [r.utm, r.params])).toEqual([
      [{ source: 'sms' }, { Partner_ID: 'K9' }],
      [{}, { ref: 'p7' }],
    ]);
    expect(importBody(rows[0]!, false)).toEqual({
      destination: 'https://a.et',
      utm: { source: 'sms' },
      params: { Partner_ID: 'K9' },
    });
  });

  it('takes a back-half column as written and names the columns it does not use', () => {
    const csv =
      'destination,back_half,link,Created\na.et,meskel-sale,https://bit.ly/x,1\nb.et,,bit.ly/y,1\nc.et,ሰላም,,1\nd.et,' +
      'x'.repeat(65);
    const parsed = readImport(csv);
    expect(parsed.rows.map((r) => r.backHalf)).toEqual(['meskel-sale', 'y', 'ሰላም']);
    expect(parsed.skipped).toEqual([
      { line: 5, reason: 'The back-half is longer than 64 characters' },
    ]);
    expect(parsed.unused).toEqual(['Created']);
  });

  it('explains a file without a long URL column', () => {
    expect(readImport('name,link\na,b').error).toMatch(/long URL column/);
    expect(readImport('').error).toBe('The file is empty.');
  });
});

const row = (n: number, more: Partial<ImportRow> = {}): ImportRow => ({
  line: n + 1,
  destination: `example.com/${n}`,
  title: '',
  backHalf: `b${n}`,
  tags: [],
  externalId: '',
  ios: '',
  android: '',
  utm: {},
  params: {},
  ...more,
});

describe('importBody', () => {
  it('adds https and keeps the back-half only when asked', () => {
    const body = { destination: 'https://example.com/1' };
    expect(importBody(row(1), true)).toEqual({ ...body, back_half: 'b1' });
    expect(importBody(row(1), false)).toEqual(body);
  });

  it('sends the reference and the phone destinations', () => {
    const [r] = readImport('url,External ID,iOS URL,android\na.et,r-7,i.et,https://b.et').rows;
    expect(importBody(r!, true)).toEqual({
      destination: 'https://a.et',
      external_id: 'r-7',
      ios_destination: 'https://i.et',
      android_destination: 'https://b.et',
    });
  });
});

const made = (url: string) => ({ index: 0, status: 201, link: { short_url: url } }) as BulkItem;
const refused = (status: number, error: string, message: string): BulkItem => ({
  index: 0,
  status,
  error: { error, message },
});

describe('runImport', () => {
  const rows = [row(1), row(2), row(3)];

  it('retries taken back-halves with new ones and reports other failures', async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce([
        refused(409, 'alias_taken', 'taken'),
        refused(422, 'url_invalid', 'Destination has no host'),
        made('https://tolink.et/b3'),
      ])
      .mockResolvedValueOnce([made('https://tolink.et/new')]);
    const progress = vi.fn();
    const result = await runImport(rows, true, create, progress);
    expect(result).toMatchObject({
      created: 2,
      renamed: [{ line: 2, backHalf: 'b1' }],
      failed: [{ line: 3, reason: 'Destination has no host' }],
      stopped: null,
    });
    expect(result.links.map((l) => l.line)).toEqual([2, 4]);
    expect(create).toHaveBeenNthCalledWith(2, [{ destination: 'https://example.com/1' }]);
    expect(progress).toHaveBeenLastCalledWith(3);
  });

  it('sends batches and stops at the plan limit', async () => {
    const many = Array.from({ length: 250 }, (_, i) => row(i + 1));
    const create = vi
      .fn()
      .mockImplementationOnce((b: unknown[]) => Promise.resolve(b.map(() => made('x'))))
      .mockImplementationOnce((b: unknown[]) =>
        Promise.resolve(
          b.map((_, i) => (i < 20 ? made('x') : refused(403, 'limit_reached', 'Plan limit'))),
        ),
      );
    const result = await runImport(many, false, create);
    expect(create).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ created: 120, stopped: 'Plan limit' });
    expect(result.failed).toHaveLength(130);
    expect(result.failed.at(-1)).toEqual({ line: 251, reason: 'Not imported: stopped' });
  });

  it('says to look first when a request got no answer', async () => {
    const create = vi.fn().mockRejectedValue(new Error('Network down'));
    const result = await runImport(rows, true, create);
    expect(result.stopped).toBe('Network down');
    expect(result.failed[0]!.reason).toMatch(/check Links/);
  });
});

describe('resultsCsv', () => {
  it('lists every row and disarms formulas', async () => {
    const rows = [row(1, { title: '=1+1', externalId: 'r,1' }), row(2)];
    const create = vi
      .fn()
      .mockResolvedValue([made('https://tolink.et/a'), refused(422, 'x', 'No host')]);
    const csv = resultsCsv(rows, await runImport(rows, false, create));
    expect(csv.split('\r\n').slice(1, 3)).toEqual([
      `2,example.com/1,https://tolink.et/a,'=1+1,"r,1",created`,
      '3,example.com/2,,,,No host',
    ]);
  });
});
