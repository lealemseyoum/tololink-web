import { beforeEach, expect, it, vi } from 'vitest';

import { reloadWhenStale } from '@/router/stale';

const missing = new TypeError('Failed to fetch dynamically imported module: /assets/x.js');

beforeEach(() => sessionStorage.clear());

it('loads the page anew when its files are gone, but not again and again', () => {
  const load = vi.fn();
  expect(reloadWhenStale(missing, '/campaigns', load, 1_000_000)).toBe(true);
  expect(load).toHaveBeenCalledWith('/campaigns');
  expect(reloadWhenStale(missing, '/campaigns', load, 1_010_000)).toBe(false);
  expect(reloadWhenStale(missing, '/campaigns', load, 1_040_000)).toBe(true);
  expect(load).toHaveBeenCalledTimes(2);
});

it('leaves other errors alone', () => {
  const load = vi.fn();
  expect(reloadWhenStale(new Error('boom'), '/links', load)).toBe(false);
  expect(load).not.toHaveBeenCalled();
});
