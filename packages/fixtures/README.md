# Fixtures

Page documents in `pages/`, each a `{ "doc": PageDocument, "context": RenderContext }` pair.
They are the contract between the repositories:

- tololink's `pages` module validates every `doc` with its Pydantic models (pytest, later);
- `packages/blocks` renders each one with Vue's server renderer (Vitest);
- `apps/render-worker` renders and writes each one, and Playwright screenshots it at 360, 768 and 1280 px (later).

Add a fixture for every template and every edge case a bug report teaches us. File name = fixture name.
`expect` lists strings the rendered HTML must contain (`contains`) or must not contain (`absent`).
