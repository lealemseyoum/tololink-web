import { describe, expect, it } from 'vitest';

import { ApiError, errorMessage, toApiError } from '@/api/errors';

describe('toApiError', () => {
  it('reads authkit errors', () => {
    const err = toApiError(401, { detail: 'Invalid credentials.', code: 'invalid_credentials' });
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(401);
    expect(err.code).toBe('invalid_credentials');
    expect(err.message).toBe('Invalid credentials.');
  });

  it('keeps authkit field errors, named or not', () => {
    const err = toApiError(422, {
      detail: 'Weak password.',
      code: 'weak_password',
      errors: ['Too short.', { field: 'email', message: 'Bad address.' }],
    });
    expect(err.fieldErrors).toEqual([
      { field: '', message: 'Too short.' },
      { field: 'email', message: 'Bad address.' },
    ]);
    expect(err.fieldMessage('email')).toBe('Bad address.');
  });

  it('reads ToloLink domain errors', () => {
    const err = toApiError(403, { error: 'limit_reached', message: 'Monthly link limit reached.' });
    expect(err.code).toBe('limit_reached');
    expect(err.message).toBe('Monthly link limit reached.');
  });

  it('reads FastAPI validation errors', () => {
    const err = toApiError(422, {
      detail: [{ loc: ['body', 'destination'], msg: 'Field required', type: 'missing' }],
    });
    expect(err.code).toBe('validation_error');
    expect(err.fieldMessage('destination')).toBe('Field required');
    expect(err.message).toBe('Field required');
  });

  it('falls back for bodies it does not know', () => {
    expect(toApiError(429, null).message).toMatch(/too many requests/i);
    expect(toApiError(502, '<html>').code).toBe('http_502');
  });
});

describe('errorMessage', () => {
  it('handles anything thrown', () => {
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('x')).toBe('Something went wrong.');
  });
});
