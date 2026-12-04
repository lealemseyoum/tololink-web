/**
 * One error type for every failed API call.
 *
 * The backend answers errors in three shapes, normalised here:
 * - authkit routes (`/auth/...`): `{ "detail": "...", "code": "...", "errors"?: [...] }`
 * - ToloLink routes: `{ "error": "<code>", "message": "...", "detail"?: {...} }`
 * - FastAPI request validation (422): `{ "detail": [{ "loc": [...], "msg": "..." }] }`
 */

export interface FieldError {
  /** Dotted path of the offending field (`""` when the error is not about one field). */
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    /** HTTP status; 0 when the request never got an answer. */
    readonly status: number,
    /** Machine-readable code, e.g. `invalid_credentials`, `limit_reached`, `validation_error`. */
    readonly code: string,
    message: string,
    readonly fieldErrors: FieldError[] = [],
    readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** The message for one field, if the server named it. */
  fieldMessage(field: string): string | undefined {
    return this.fieldErrors.find((e) => e.field === field)?.message;
  }
}

type Json = Record<string, unknown>;

function isObject(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function text(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback;
}

/** ToloLink's domain messages are lower-case fragments ("destination has no host"). */
function sentence(message: string): string {
  return message.charAt(0).toUpperCase() + message.slice(1);
}

function fieldErrorsFrom(list: unknown): FieldError[] {
  if (!Array.isArray(list)) return [];
  return list.map((item): FieldError => {
    if (typeof item === 'string') return { field: '', message: item };
    if (!isObject(item)) return { field: '', message: String(item) };
    if (Array.isArray(item.loc)) {
      // FastAPI: loc = ["body", "email"]; drop the location part.
      const path = item.loc.slice(1).map(String).join('.');
      return { field: path, message: text(item.msg, 'Invalid value') };
    }
    const field = typeof item.field === 'string' ? item.field : '';
    const message = text(item.message, text(item.msg, text(item.detail, 'Invalid value')));
    return { field, message };
  });
}

const STATUS_TEXT: Record<number, string> = {
  401: 'Please sign in.',
  403: 'You are not allowed to do that.',
  404: 'Not found.',
  429: 'Too many requests. Please wait a moment and try again.',
};

/** Build an {@link ApiError} from a failed response's status and parsed JSON body (or `null`). */
export function toApiError(status: number, body: unknown): ApiError {
  const fallback = STATUS_TEXT[status] ?? `The server answered ${status}.`;
  if (isObject(body)) {
    if (typeof body.error === 'string') {
      return new ApiError(status, body.error, sentence(text(body.message, fallback)), [], body);
    }
    if (Array.isArray(body.detail)) {
      const errors = fieldErrorsFrom(body.detail);
      return new ApiError(status, 'validation_error', errors[0]?.message ?? fallback, errors, body);
    }
    if (typeof body.code === 'string' || typeof body.detail === 'string') {
      const code = typeof body.code === 'string' ? body.code : `http_${status}`;
      const message = typeof body.detail === 'string' ? body.detail : fallback;
      return new ApiError(status, code, message, fieldErrorsFrom(body.errors), body);
    }
  }
  return new ApiError(status, `http_${status}`, fallback, [], body);
}

/** A user-facing message for any thrown value. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong.';
}
