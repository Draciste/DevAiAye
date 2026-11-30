# Fieldwork with browser controls and data transfers

AnArcheolog reported these cases while using DevAiAye 0.4.58 on Copernicus,
EUMETSAT and ČHMÚ. The changes below apply to the scoped Playwright provider
and reuse the existing browser permissions and ownership records.

## Actions and controls

- `actOn` supports the provider's execution realm without a global
  `performance` or timer. The fallback uses the realm clock and the
  Playwright wait method. If the locator no longer resolves to exactly one
  element after preflight, `ACTION_TARGET_CHANGED` identifies the count and
  reports that no action or focus change was dispatched.
- `semanticAction` reports a stale reference observed before dispatch.
  After a locator-action error it can sample the original element's
  visibility, box, enabled state, viewport and center hit. This is a
  later observation. Inspect the effect and use `semanticResolve` and
  `targetDiagnostics073` when a fresh target is needed. Nothing is replayed.
  Playwright's own actionability rules still apply.
- For custom icons use the `nonsemantic-controls` or `understand-control`
  recipe. `controlCandidates` with `detail: "evidence"` and a narrow
  selector adds label, icon and nearby-row clues. A candidate and its
  sampled geometry may be insufficient to identify a safe action.
- `readPage` with `urlMode: "path"` returns HTTP(S) origin and path for
  structured URLs and strips query, fragment and userinfo. Other schemes
  retain the scheme only. Page text, titles and labels keep their original
  content. The existing `raw` mode remains the default. For text only,
  use `collectControls: false`. Use a narrower selector and
  `independentBudgets: true` when prose and controls need separate bounds.

## Transfers and navigation

- Browser fetch reads coalesce bounded short source chunks across the bridge.
  The transfer receipt separates browser source reads and bridge read calls.
  A short coalescing wait preserves the pending read for the next call.
  Identified deadline, missing reader and stream errors are separate from EOF.
  `.part` evidence and existing content, range and integrity checks apply.
- A provider-reported native download start has a `download` handoff on
  open errors and on `navigationStatus072`. It carries the original attempt
  timing and URL hash. Use the original entry in Chrome Downloads or an
  armed download observer and verify the selected local file. The scoped
  Playwright route can inspect its saved attempt without native Chrome/CDP
  navigation access. Full native status and native file path can remain
  unavailable. Playwright documents file events and their timing separately.
- Closing an owned tab can recognize that the original Playwright Page was
  already closed. A Chrome error document is closable only when the same
  recorded Page still belongs to the connection and has never been released.
  A Playwright Page close is scoped evidence.

## MCP and geospatial fieldwork

- Ask `devaiaye_schema` for `browser.attach`, `browser.open`,
  `browser.dev`, `browser.closeOwned` or other browser actions to obtain
  a valid action-specific MCP wrapper. Use `navigationTimeoutMs` on the
  open wrapper and `timeoutMs` on attach.
- `SESSION_BUSY` identifies the blocking action and may include its method
  and tab. Calls on the same MCP session remain serialized. Use the
  same-tab `readBatch` for grouped observations. Truly independent tab
  tasks can use separately authorized sessions if their scope and resource
  budget permit that.
- The `geospatial-fieldwork` recipe combines existing map, discovery,
  observation and asset transfer functions. Record the service protocol,
  layer, time dimension, CRS, extent, dimensions and expected media type
  for the selected task. Keep catalogue metadata, a rendered map and the
  original measured product distinct. Use only the documented query scope
  supported by the service.
- Select the scoped route with `provider:"playwright-extension-pages"` and
  `recipeSurface:"mcp"` if using that MCP connection. Use a small
  `visualInventory` count to list scoped visual-element and frame-owner boxes.
  Add `visualTypes:["canvas","iframe"]` to spend that budget on relevant
  types. Filtering occurs before the item limit.
  Follow `frameSummary` and the selected `readTarget` into embedded documents.
  Pass the same receipt as `diagnoseRoutes.frameTarget` for passive child
  document discovery. A stale target returns `source-changed`; obtain a new
  inventory. The selected-frame path does not use a tab-wide response handle.

## Widget state and tables

Use `readPage` with `widgetState:true` on a selected control to read its
declared `aria-controls` targets, layout visibility, bounded grid text and
mounted listbox options. The option fields report local ARIA declarations
and bounded DOM labels. For computed accessible names, use an ARIA snapshot.
Use `includeFormValues:true` only when the selected value is needed. Compare
the local state before and after the action when establishing a change.

To read a large mounted table, select a table, grid, row group or row and pass
`gridPage:{rows:20}`. Use its returned `nextOffset` as `gridPage.offset` and
`gridPage.document` as `gridPage.expectedDocument` with the same selection and
visibility options. Check `completeWithinPage` and `hasMore`. If the page could
not be completed, adjust the row, node or text bounds before continuing.
General DOM prose is omitted from this mode. This is pagination of mounted
DOM rows, which can change without navigation. It does not enumerate
unmounted virtual rows or server-side pages.

For drift detection, opt in with `gridPage:{rows:20,guardContinuation:true}`,
then pass `gridPage:{rows:20,cursor:previous.gridPage.nextCursor}` and keep
the selection, visibility and exclusions. The cursor compares document,
root, options and a bounded fingerprint of the preceding DOM. It may
reject a changed or unverified prefix, and can be unavailable when the
witness budget runs out. Restart from the current root if the prefix
changed. This is a local drift check, not a transactional dataset snapshot.
Stored source recipes can request the first page. Continue with the live
receipt from that document.

An ARIA listbox root uses the same bounds and continuation fields.
`gridPage.representation:"options"` identifies its `listboxOptions`
instead of table rows. A cell or cell descendant uses
`gridStructure:true` to read its row context. `readFrame050` accepts
`gridPage`, `widgetState` and `visualTypes` for the selected child document.

For `timedObservations`, `delayedRead` and `runTimedCommands`, a
`readPage` with `urlMode:"path"` projects the corresponding receipt URL
as well as the read. The run source is projected if any scheduled read
requests it. Source continuity still checks the exact acquired URL and
document internally. A clipped requested visual inventory or widget
returns a partial status. A complete grid page may have additional rows
without making that page partial.

[Playwright actionability](https://playwright.dev/docs/actionability)
· [Playwright downloads](https://playwright.dev/docs/downloads)
