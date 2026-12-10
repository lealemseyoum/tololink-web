import { describe, expect, it } from 'vitest';

import type { Link } from '@/api/types';
import { addTag, linksToCsv } from '@/features/links/bulk';
import { readImport } from '@/features/links/importCsv';

const link = (fields: Partial<Link>) =>
  ({
    title: null,
    short_url: 'https://tolink.et/a',
    long_url: 'https://example.com',
    tags: [],
    created_at: '2026-12-01T00:00:00Z',
    archived: false,
    ...fields,
  }) as Link;

describe('linksToCsv', () => {
  it('quotes what needs quoting and can be imported back', () => {
    const csv = linksToCsv([
      link({ title: 'Sale, "big"', short_url: 'https://tolink.et/sale', tags: ['a', 'b'] }),
      link({ archived: true }),
    ]);
    expect(csv.split('\r\n')[1]).toBe(
      '"Sale, ""big""",https://tolink.et/sale,https://example.com,a;b,2026-12-01T00:00:00Z,false',
    );
    const back = readImport(csv);
    expect(back.rows[0]).toMatchObject({
      title: 'Sale, "big"',
      backHalf: 'sale',
      tags: ['a', 'b'],
    });
    expect(back.rows).toHaveLength(2);
  });
});

describe('addTag', () => {
  it('adds a new, trimmed tag only', () => {
    expect(addTag(['a'], ' b ')).toEqual(['a', 'b']);
    expect(addTag(['a'], 'a')).toBeNull();
    expect(addTag(['a'], '  ')).toBeNull();
    expect(
      addTag(
        Array.from({ length: 20 }, (_, i) => `t${i}`),
        'x',
      ),
    ).toBeNull();
  });
});
