# DevAiAye 0.5.2

## Catalogue and reading

- The guide verifier opens installed catalogue paths under the package root or
  under `docs/`. It hashes the exact file bytes. Schema and CLI help references
  reflect the installed layout.
- Snapshots require one selector match by default in both DOM and ARIA.
  `selection: "first"` explicitly selects the first match. A missing selector
  returns immediately by default. `selectorWaitMs` enables a bounded wait for
  attachment. DOM takes CSS and ARIA takes a Playwright locator.
- MCP returns the relevant observation bound and a next step when it cannot
  capture a snapshot. `readPage` reports DOM coverage even without grid output.
  `readFrame050` uses the document element when the frame has no body and the
  caller leaves the selector implicit. A missing main scope can point to
  independently inventoried child frames.
- A retained observation handle can be the diff base in its originating
  session. The source and selection still have to match. Failed artifact writes
  release retention created just for that failed call.

## Fieldwork routes

- Use `readPage` with `visualInventory` for selected DOM element geometry, or
  `widgetState` for a selected control and its declared `aria-controls` targets.
  Current form values require explicit inclusion. The scoped map recipe
  connects frame discovery, selected frame reads and passive route evidence.
- `readPage` with `gridPage` reads a bounded page in one selected table/grid.
  Continuations use the returned offset and document identity. Row order and
  content can still change in the same document. This covers the mounted DOM.
- `catalog --recipe NAME --recipe-surface mcp` lists matching steps and calls out
  steps requiring other interfaces. Use the actual provider projection as needed.
- Timed `readPage` acquires document identity and DOM in one provider command per
  sample. Renderer timestamps supplement the host timing. Scheduled times
  remain best effort.

See the [observation guide](../OBSERVATION082.md), [fieldwork guide](../FIELD100.md),
and [repository checks](../REPOSITORY_CHECKS.md).
