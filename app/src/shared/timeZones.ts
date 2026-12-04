/** IANA time zones for pickers, with East Africa first (most ToloLink users). */
const PREFERRED = ['Africa/Addis_Ababa', 'Africa/Nairobi', 'UTC'];

export function timeZoneOptions(): string[] {
  let all: string[];
  try {
    all = Intl.supportedValuesOf('timeZone');
  } catch {
    all = [];
  }
  return [...PREFERRED, ...all.filter((z) => !PREFERRED.includes(z))];
}

/** Filter for a `q-select` with `use-input`: case-insensitive match on any part of the name. */
export function filterTimeZones(all: string[], needle: string): string[] {
  const n = needle.trim().toLowerCase().replace(/\s+/g, '_');
  return n ? all.filter((z) => z.toLowerCase().includes(n)) : all;
}
