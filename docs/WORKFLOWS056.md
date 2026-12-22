# Field-work refinements — DevAiAye 0.4.15

Source: AnArcheolog's workspace report
`docs/anarcheolog/reports/2026-11-13-radostin-gruntovni-knihy/DEVAIAYE_REPORT.md`
and its findings/evidence. It reported no new confirmed core defect. Historical
reports remain unchanged. Recommendations below are useful options according to
the task, not a mandatory sequence, fixed priority or compulsory extra work.

## Text, forms and selected records

R01: [verifyText](TEXT056.md) compares a selected current field/DOM property with a
local UTF-8 artifact or digest/lengths. The local path/payload is not sent into the
page. Exact comparison is default; line-ending and final-newline normalization
are explicit. Short results avoid echoing a long payload; full source output and
bounded first difference are opt-in. Materialization and any fallback transport
cost remain visible. A matched representation is not server-storage attestation.

R02: [observeFormOutcome](OUTCOME056.md) composes existing read-only state waiting.
Input acknowledgement, challenge, form return, validation error and result
candidate remain separate. After navigation make a fresh observation in the
authorized claimed tab; do not rewrite an old document's operation as verified.
Use existing handoff/capsules when useful, read actual current state on resume,
then separately verify selected result data. Popup work uses the existing popup
observer/opener relation; a similar URL is insufficient to claim ownership.
No automatic submit, re-submit, force click or challenge solving is added.

R03/R04/R08: [formSummary, inspectSections and readSections](READING056.md) expose
compact form metadata and explicit scoped acquisition using existing primitives.
Long textarea values and hundreds of select options need not fill each response.
Selected values are explicit; `semanticOptions` retains complete continuation.
Landmarks include navigation and are candidates rather than inferred relevance.
An archival recipe can separate selectedRecord/breadcrumb/parent/childrenSummary
from fullTree. Preserve original coverage and meaningful comments/attachments;
a selected description is not a digitized original or the complete archive.

## Optional syntax and phase diagnostics

R05: `local.checkRawSyntax({code,mode:'callback'})`, or `{path:absoluteLocalJS}`,
compiles syntax without executing code or opening a browser. `mode:'body'` checks
the body of an async target callback. A positive result proves only parsing, not
function type, permissions, correct arguments, safety, read-only status or effects.
Use normal trusted-caller code boundaries. Raw source/error snippets are not echoed.

Library `effect(tab,{code,validateSyntax:true,...})` optionally performs this check
before source queries or journal dispatch. A parse rejection has phase `parse`,
dispatch `not-attempted` and effectUnknown false. A later actual dispatch timeout
retains its usual uncertainty. Existing default behavior is unchanged. Prefer
structured `waitForState` where it fits; its timeout includes transport reserve.
For raw Playwright calls, `waitForFunction(fn,arg,{timeout})` places options in
the third argument. `target.evaluate` browser expressions and Node expressions
have different globals. No label makes arbitrary raw code read-only.

## Continue an existing task without acquiring unrelated tabs

R06: CLI persists its claims; a new `BrowserAccess` object starts with no in-memory
claim. Reuse the intended session and its supported attachment, then explicitly
claim the known authorized tab. A saved session name, URL or claims file alone
does not grant fresh access or ownership. Validate current identity for the next
operation; reject stale assumptions or establish a new observation deliberately.

```js
// Use an authorized BrowserAccess instance whose attach completed.
// On recovery use session inspect to check the original attachment and claim.
const browser = readyAuthorizedBrowserAccess;
await browser.claim(knownAuthorizedTabId); // borrowed by default
const identity = await browser.identity(knownAuthorizedTabId);
// Compare expected document/URL before resuming a document-bound action.
// Reading the current page may instead establish a fresh observation.
```

Use `owned:true` only with justified knowledge that the task owns that tab,
for example its own verified creation receipt and current connection. An observed popup remains borrowed unless independent creation evidence establishes task ownership.
Never infer ownership from a matching title/URL, and never claim Welcome as a
content tab. Existing createTaskCapsule/resumeTaskCapsule and handoff methods
preserve their source checks. Cleanup closes exactly task-owned tabs and detaches
the session; a borrowed tab is preserved. Scheduled Welcome closure remains
unverified until separately observed. This guide does not add automatic restore
or replace identity checks with a stale local file.

## Current versus historical evidence

R07: existing `writeRunManifest` optionally accepts bounded `events`. The same
pure `local.summarizeWorkflowEvents({events})` returns the current last event and
separate lastObservation, with no stale-field merge. Sequence is caller-defined,
strictly increasing; timestamps are optional unambiguous UTC instants and are not
used to reorder evidence from different clock domains. Known phases: prepared,
parse-rejected, dispatch-attempted, observed, verified. A verified event remains a
caller claim referencing evidence, not independent attestation. No journal is
changed and no separate persistent transaction engine is created.

Partial snapshots can carry `{returned,available,truncated,unit}`; unknown total
is null. Keep original observations immutable and use a neutral artifact name
until its actual status is known. A receipt's prepared time cannot establish when
a later dispatch occurred. The manifest retains both event history and its
derived current view; complete raw artifacts remain separately available.

Example event history: prepared → dispatch-attempted → observed/challenge →
observed/form-returned → parse-rejected → dispatch-attempted → observed/result-
candidate → verified/selected-representation-matched. No step by itself authorizes
repeating the action. Further action depends on actual reconciliation and scope.

## Elapsed event windows

Use `devaiaye parity selectEventWindow --request-file window.json` or
`devaiaye_artifact` with method `selectEventWindow` and this request.

```json
{"until":"2026-03-28T10:07:00+01:00","elapsedMs":3600000,"events":[
  {"id":"play-1","start":"2026-03-28T09:05:00+01:00","end":"2026-03-28T09:09:00+01:00"},
  {"id":"play-2","start":"2026-03-28T09:07:00+01:00"},
  {"id":"play-3","start":"2026-03-28T09:02:00+01:00"}
]}
```

The interval includes the lower bound and excludes the upper bound.
Both first plays overlap, but only play-2 started inside. The end of
play-3 is missing, so its overlap is uncertain. Use actual UTC offsets
or Z with seconds and up to three fractional digits. Durations are
positive elapsed milliseconds up to 365 days. The local operation reads
up to 5,000 supplied events. It cannot establish that the source listed
every event. Collect all relevant hourly blocks, including the preceding
one. Use one ID per occurrence. Equivalent instants with the same ID
deduplicate. Conflicting intervals under one ID are reported separately.
Check `startedComplete` and `overlapComplete` for the supplied set.
