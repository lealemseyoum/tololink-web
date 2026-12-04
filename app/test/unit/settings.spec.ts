import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/errors';
import { finishReauth, reauthState, withReauth } from '@/features/auth/reauth';
import { filterTimeZones, timeZoneOptions } from '@/shared/timeZones';
import { describeUserAgent } from '@/shared/userAgent';

const stepUp = () => new ApiError(401, 'step_up_required', 'Please confirm it is you.');

describe('withReauth', () => {
  it('returns the result when no confirmation is needed', async () => {
    await expect(withReauth(() => Promise.resolve(7))).resolves.toBe(7);
    expect(reauthState.open).toBe(false);
  });

  it('asks for the password on step_up_required and retries once', async () => {
    const call = vi.fn().mockRejectedValueOnce(stepUp()).mockResolvedValueOnce('done');
    const result = withReauth(call);
    await vi.waitFor(() => expect(reauthState.open).toBe(true));
    finishReauth(true);
    await expect(result).resolves.toBe('done');
    expect(call).toHaveBeenCalledTimes(2);
    expect(reauthState.open).toBe(false);
  });

  it('gives up with the original error when the user cancels', async () => {
    const call = vi.fn().mockRejectedValue(stepUp());
    const result = withReauth(call);
    await vi.waitFor(() => expect(reauthState.open).toBe(true));
    finishReauth(false);
    await expect(result).rejects.toMatchObject({ code: 'step_up_required' });
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('passes other errors through without asking', async () => {
    const err = new ApiError(403, 'permission_denied', 'No.');
    await expect(withReauth(() => Promise.reject(err))).rejects.toBe(err);
    expect(reauthState.open).toBe(false);
  });
});

describe('time zones', () => {
  it('lists East Africa first, without duplicates', () => {
    const all = timeZoneOptions();
    expect(all[0]).toBe('Africa/Addis_Ababa');
    expect(new Set(all).size).toBe(all.length);
  });

  it('filters by any part, spaces as underscores', () => {
    const all = ['Africa/Addis_Ababa', 'Europe/Berlin', 'America/New_York'];
    expect(filterTimeZones(all, 'addis ab')).toEqual(['Africa/Addis_Ababa']);
    expect(filterTimeZones(all, 'new york')).toEqual(['America/New_York']);
    expect(filterTimeZones(all, '')).toEqual(all);
  });
});

describe('describeUserAgent', () => {
  it.each([
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36',
      'Chrome on Windows',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
      'Safari on iOS',
    ],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox on Linux'],
    [
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0',
      'Edge on Windows',
    ],
    [null, 'Unknown device'],
    ['curl/8.5.0', 'curl/8.5.0'],
  ])('%s', (ua, expected) => {
    expect(describeUserAgent(ua)).toBe(expected);
  });
});
