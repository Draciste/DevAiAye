# DevAiAye 0.4.37 — merged independent audit repairs

Historical scoped qualification: `AUDIT078_VERIFICATION.json`. The three original
0.4.36 reports remain unchanged under their owning projects. Merge decisions and
implementation evidence (development checkout only): `audits/2026-11-16-v0437-merged-repairs/`.

## Correctness, feedback and recovery

- A repeated claim preserves a current creation-backed owned lease. Fresh borrowed
  claims still get a new generation; stale connection identity is not accepted.
- Storage cleanup detects an intervening change before another own write and uses
  the newly observed baseline. It does not lock out humans or independent clients.
- MCP serializes the whole operation **per browser session** by rejecting overlap
  with `SESSION_BUSY`, `dispatch:not-attempted`, `effectUnknown:false`. Unrelated
  sessions remain concurrent. Reconcile an uncertain active operation before retry;
  a rejected overlapping operation did not cancel the first one.
- Job cleanup supports bounded continuation: `closeOwnBrowserJobs({maxItems:100,
  cursor:0})` returns `nextCursor`. It is now a global developer route, callable
  through CLI/MCP without a target tab. Follow its returned cursor while the saved
  directory is stable; directory enumeration changes can cause gaps/duplicates.
  Restart/reconcile after concurrent changes. Detach still performs one bounded
  cleanup page and reports its limits. A cancellation request never proves stop.
- `waitForState` reports inconclusive bounded text as incomplete at the deadline,
  while retaining a decisive observed state. Its text predicate covers supported
  open shadow content and slots. Closed roots/frames and resource bounds remain
  explicit. `waitAndRead068.text` retains its intentionally exact DOM-text contract;
  the schema now describes it instead of silently changing it to substring search.
- Popup option text, DOM-watch values, section metadata and media time ranges now
  identify clipping/count limits separately from event loss or list completeness.
  A positive caption observation remains true; a negative result is unknown when
  relevant tracks remain uninspected.
- Rich-app projection does not split valid surrogate pairs at a budget boundary.
  Its selected map object exposes bounded signature evidence, including a possible
  DOM-node/name collision; this does not discover hidden global models or prove a
  particular library instance. Signature inspection avoids invoking accessors.
- JSON lexical magnitude is checked before rounded Number comparison, and nonzero
  underflow is rejected explicitly. Direct writer/reader and revision boundaries
  agree on the supported numeric range. Exact large IDs should use strings or an
  explicitly supported lossless representation. Ordinary binary64 approximation
  of decimal fractions remains; this is not arbitrary-precision arithmetic.
- Resume checks the saved prefix length/digest before another request. Older
  checkpoints without integrity evidence, changed partials and uncheckpointed
  crash tails require explicit reconciliation rather than silent combination.
  A local digest is not authentication against someone able to rewrite metadata.
- Explicit expanded retained-result bounds flow into inspect/select parsing; the
  existing node/output limits and original chunk/export alternatives remain.
- Source-map lookup selects the actual nearest generated position, including an
  unmapped boundary, without assuming encoded segment order. No source fetch is
  introduced. LL-HLS PART GAP is propagated, gaps are not fetched as ordinary
  material, and trailing partial durations are counted without counting their
  completed parent segment twice. An implicit range for a media segment uses the
  previous full segment on the same URI. An implicit range for a part uses the
  previous part on the same URI within the same parent. DASH reports known
  holes between periods, static presentation duration conflicts, and uncovered
  static SegmentTemplate and timed SegmentList edges. SegmentList timeline counts
  are compared with the listed URLs. Representations without declared list timing
  report `timingCoverage.state:'unverified'`. The declared resource URLs remain available.
  Coverage describes the manifest and leaves playback and publisher intent
  unverified.

## Diagnostic stdout: explicit receipt acknowledgment

`diagnostics read --handle H --mode full` saves a replayable local pending page
before returning it and **does not advance the saved read cursor**. Its delivery
metadata supplies `cursor` and `pageId`. After receiving the page, call
`diagnostics ack --handle H --ack-cursor N --ack-page-id ID` with both values.
If the checkpoint predates page IDs, read it again to assign its ID while
retaining its original contents.
Until acknowledgment or a committed file export, another matching read returns the same page. Closing with a
pending page refuses instead of discarding it. Mode/handle mismatches require
reconciliation; no automatic new observer read is hidden in recovery.

Read, file export, acknowledgment and close acquire the same local transaction
marker per resolved handle path, including across CLI sessions. A competing
command returns `DIAGNOSTICS_HANDLE_BUSY`; retry when the active command ends.
After interruption, inspect the marker at
`H.diagnostics-pending.json.recovery` and its recorded PID. Remove that marker
only once the operator establishes the recorded caller is gone. Retain the
handle and pending page for reconciliation.

`diagnostics read --handle H --mode full --output FILE` saves the page and
commits its ID, output path and cursor in the handle. If that exact page is
still pending after the commit, the next read (stdout or file) returns
`state: already-exported`, the original path and page ID, and attempts cleanup.
No new artifact or observer read occurs in that call. Check the cleanup result,
then read again to get the next page. The receipt describes the earlier save;
the original file's current availability and contents are not checked again.
The exact same `--output` path also supports recovery when its retained page
matches the saved file receipt. An existing path without a matching retained
page remains a collision. Use a fresh path for each new export.
An older unmarked checkpoint, or a checkpoint whose cursor commit could not be
established, can still be exported to a fresh path. Its receipt carries
`recoveredFromCheckpoint` and the same known page ID for reconciliation.

If the pending page's exact ID and cursor instead match the
saved acknowledgement, file export removes that checkpoint before reading from
the saved cursor. If removal cannot be confirmed, the command stops and returns
the exact acknowledgement ID and cursor for retry via `diagnostics ack`.
Stdout contains the file path, page ID, saved cursor and checkpoint
cleanup status. If stdout delivery fails, stderr carries those details in
`effectReceipt.diagnostics`. A transaction marker cleanup failure appears in
`recoveryCleanup` alongside the operation outcome. These receipts report local
writes and cleanup status.

A pipe-write completion does not prove consumer processing. Acknowledgment is an
explicit caller statement. If acknowledgment itself has uncertain delivery, inspect
the saved handle and checkpoint before retry. The existing fresh-file export route
continues to preserve the page across failed artifact/cursor publication. Pending
diagnostics may contain sensitive raw data; they stay local under the selected
handle path and normal file protections. No redaction is silently imposed on full
diagnostic data.

## Useful discovery with low overhead

The existing `readPage`, `preflight`, `actOn` and `waitForState` methods now have
typed developer routes through the same MCP facade. Read/action targets keep their
role/name, label, selector and within/nth options. Consult the exact schema and
implementation constraints; input validation does not attest application success.
Invalid developer method/scope shapes are explicitly `not-attempted` instead of
returning unknown dispatch metadata. Provider failures are not relabeled as safe.

`findScrollContainers078` is a bounded **read-only geometry/CSS diagnostic** for a
selected light-DOM subtree and optional ancestors. It returns candidate selectors,
axes, geometry, observed counts and coverage; it neither scrolls nor selects the
best container automatically. Revalidate the source and use an application
postcondition for subsequent scrolling. No assumption about AG Grid class names,
server row count or hidden frames is made. Traversal limits do not bound the
native CSS selector engine, layout work or all renderer peak allocations.
Use standard DOM CSS here and in the semantic readers. A Playwright-only
locator is rejected as input before any action. Native `select` options
use `semanticOptions`; an explicitly associated custom popup has a separate
`probePopupOptions` route.

MCP still exposes five facade tools. Full value conventions remain the default.
For clients retaining connection-local context, the full metadata includes
`valueConventionsHash`. An explicit `conventions:{mode:"reference",hash:"..."}`
acknowledges a dictionary previously offered by that same MCP process and enables
short references for later responses on that connection. Request
`conventions:{mode:"full"}` to restore full metadata. New connections start full;
unknown hashes fail before operation dispatch. This saves repeated metadata bytes,
not acquisition work, and no billed token saving is asserted. Individual source
units/time-zone/clock metadata always takes precedence and is never removed.

## Distribution and qualification

The active Node requirement is consistently >=22.19.0. Old platform receipts keep
their original dates/scope. A fresh runtime package installs dependencies with
`npm run setup`; if absent, create `bridge.config.json` from `bridge.example.json`
before attachment. The optional MCP template uses configurable portable paths and
is disabled by default. Never copy credentials into a distributable package.

Tests are development-checkout-only; relevant guide commands now say so. Historical
research/receipts not selected for distribution are explicitly source-only.
Visual regression fixtures belong to `tests/fixtures`, not historical audit output.
The JSON integrity regression builds a valid manifest and asserts the actual
duplicate-key rejection rather than passing merely because a file was missing.

Current verification distinguishes source/synthetic tests, local HTTP, actual MCP,
Windows Chrome and external page observations. No automatic vendor patch, browser
permission change, platform-wide lock, global focus override or repeated deep scan
is added. The upstream reference group races and token-in-process-arguments exposure
retain their stated evidence limits; normal authorized automatic admission remains.
