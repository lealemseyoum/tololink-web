import { describe, expect, it, vi } from 'vitest';

import {
  backHalfOf,
  importBody,
  parseCsv,
  readImport,
  runImport,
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
      },
      {
        line: 4,
        destination: 'shop.example.et/meskel',
        title: 'የመስቀል ቅናሽ',
        backHalf: '',
        tags: ['holiday'],
      },
    ]);
  });

  it('explains a file without a long URL column', () => {
    expect(readImport('name,link\na,b').error).toMatch(/long URL column/);
    expect(readImport('').error).toBe('The file is empty.');
  });
});

describe('importBody', () => {
  const row = { line: 2, destination: 'example.com', title: '', backHalf: 'x', tags: [] };
  it('adds https and keeps the back-half only when asked', () => {
    expect(importBody(row, true)).toEqual({ destination: 'https://example.com', back_half: 'x' });
    expect(importBody(row, false)).toEqual({ destination: 'https://example.com' });
  });
});

describe('runImport', () => {
  const rows = [1, 2, 3].map((n) => ({
    line: n + 1,
    destination: `example.com/${n}`,
    title: '',
    backHalf: `b${n}`,
    tags: [],
  }));

  it('retries a taken back-half with a new one and reports other failures', async () => {
    const create = vi
      .fn()
      .mockRejectedValueOnce({ status: 409, message: 'taken' })
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce({ status: 422, message: 'Destination has no host' })
      .mockResolvedValueOnce({});
    const progress = vi.fn();
    const result = await runImport(rows, true, create, progress);
    expect(result).toEqual({
      created: 2,
      renamed: [{ line: 2, backHalf: 'b1' }],
      failed: [{ line: 3, reason: 'Destination has no host' }],
      stopped: null,
    });
    expect(create).toHaveBeenNthCalledWith(2, { destination: 'https://example.com/1' });
    expect(progress).toHaveBeenLastCalledWith(3);
  });

  it('stops at the plan limit', async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce({ status: 403, code: 'limit_reached', message: 'Plan limit' });
    const result = await runImport(rows, false, create);
    expect(result.created).toBe(1);
    expect(result.stopped).toBe('Plan limit');
    expect(result.failed.map((f) => f.line)).toEqual([3, 4]);
    expect(create).toHaveBeenCalledTimes(2);
  });
});
