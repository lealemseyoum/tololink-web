# Fixtures

Page documents in `pages/`: `{ "doc", "context", "valid", "expect" }`. They are the contract tests:

- `packages/core` checks that `validate(doc).ok` equals `valid`;
- `packages/blocks` renders them with Vue's server renderer;
- `apps/renderer` renders each one and checks `expect.contains` / `expect.absent` against the HTML.

A host can run its own integration tests against the same files. Add one for every template
and for every edge case a bug report teaches us. File name = fixture name.
