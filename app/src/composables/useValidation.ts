import { reactive } from 'vue';

/**
 * Form validation without a form library: `validate({ field: 'message when invalid' | falsy })`
 * records one message per field and returns true when all are valid.
 */
export function useValidation() {
  const errors = reactive<Record<string, string>>({});
  function validate(checks: Record<string, string | false | null | undefined | 0 | ''>): boolean {
    let ok = true;
    for (const [field, message] of Object.entries(checks)) {
      errors[field] = message || '';
      if (message) ok = false;
    }
    return ok;
  }
  function clear() {
    for (const k of Object.keys(errors)) errors[k] = '';
  }
  return { errors, validate, clear };
}
