// Download the backend's OpenAPI document into openapi/tololink.openapi.json.
// Usage: TOLOLINK_API_URL=http://localhost:8000 npm run api:fetch && npm run api:types
import { writeFile } from 'node:fs/promises';

const base = process.env.TOLOLINK_API_URL ?? 'http://localhost:8000';
const url = new URL('/api/v1/openapi.json', base);
const res = await fetch(url);
if (!res.ok) {
  console.error(`GET ${url} answered ${res.status}`);
  process.exit(1);
}
const doc = await res.json();
await writeFile(
  new URL('../openapi/tololink.openapi.json', import.meta.url),
  JSON.stringify(doc, null, 2) + '\n',
);
console.log(`Saved ${Object.keys(doc.paths).length} paths from ${url}`);
