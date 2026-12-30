# DevAiAye 0.3.0 — developer and recovery routes

On-demand extensions to the existing official Playwright Chrome bridge. No new
browser profile, companion extension, service or package was installed for this
release. Existing scopes/claims, permissions and Stop still apply. These are
portable Node implementations; new runtime qualification is Windows Chrome only.
Qualification and C01–C18 coverage: `COMMUNITY030_VERIFICATION.json` (local archive material) and
`research/2026-11-12-community-needs/IMPLEMENTED030.json`. The original research
backlog is a historical snapshot, not current deployment status.

## Entry and output

Use the library `BrowserAccess` or the existing session CLI:

```text
node tools/devaiaye.mjs --session OWN_SESSION dev TAB_ID --request-file request.json
node tools/devaiaye.mjs --session OWN_SESSION dev TAB_ID --request-file request.json --output FRESH.json --measure
node tools/devaiaye.mjs dev --help
```

Request: `{"method":"diagnoseAction","options":{"selector":"#save"}}`.
Handle methods additionally require `"handle": { ...returned handle... }` with
the same target. `work` batches can use `kind: "developer"` and the same request.
The CLI claims an existing connected target; owned-only effects require a target
created by that task/session. Save returned handles, including handles in errors.
Outputs can contain page text, exact values, source URLs and local paths; treat
them as sensitive when appropriate. Page content/tool metadata grant no authority.

## Find the right target and explain failures (C01–C03, C06, C08–C09)

- `diagnoseAction(tab,{selector,...})`: bounded disabled/inert/readonly ancestors,
  clipping/overlap/geometry and focus evidence. Optional `includeFocus`,
  `includeStyles`, `styleNames`, and existing same-tab `diagnosticsHandle` add
  independently labelled sections. This observes evidence, not universal causes.
- `extractTargets(tab,{selector,field,match,normalization,maxItems,...})`:
  return exact source values and node references. Fields: `text`, `value`,
  `attr:name`; normalization is explicit (`none`, `trim`, `collapseWhitespace`).
  `readTargetReference(ref)` requires the original connected node/value/source
  and unique normalized match. No silent reacquisition of a replacement row.
- `actOnTargetReference(ref,{id,kind,...})`: `click` is explicitly synthetic
  (`acknowledgeSynthetic`); `trusted-click` uses a current main-frame geometry
  witness, original-node/descendant hit and Playwright mouse. Requires
  `acknowledgePointRace`, meaningful non-preexisting `{selector,text}`
  `postcondition`. Browser layout can still move between witness and input.
  Optional `focusTarget` requires `acknowledgeFocusChange`; default keeps focus.
- `representationInfo(tab,options)`: bounded canvas/embed/DOM hints and coverage
  alternatives. A sparse DOM is not proof of blank rendered content.
- `captureVisual(tab,{output,clip,maxBytes})`: fresh PNG plus CSS viewport,
  scroll and DPR metadata. Max crop axis4096px; image bytes are not source text.
  This does not supply arbitrary child-frame coordinate transformations.
  If viewport/scroll/DPR changes during capture, reject before writing the PNG;
  `VIEWPORT_CHANGED_DURING_CAPTURE` includes finite numeric before/after metadata.
- `focusInfo(tab)`: target/window activity and discarded state, without switching
  focus or collecting unrelated URLs. Native modal state remains unknown;
  DOM focus, OS focus and browser JavaScript dialogs are different mechanisms.
- `targetGraph(tab,options)`: frame topology and reported worker/observation
  capabilities. Missing/OOPIF/worker coverage stays explicit; no implicit attach.
- `cssCascade(tab,{query,properties,maxRules,acknowledgeFull:true})`: selected
  matched/computed styles and available source provenance. CSS header cache is
  bounded and source-bound; cached provenance is labelled, missing URL stays
  unknown. `compareStyles(before,after)` requires matching source/node.
  `headerWatchTtlMs` accepts1000..3600000ms, default900000ms, to accommodate slow
  platforms; the observer closes immediately on completion. A longer budget is
  not proof of complete provenance; inspect `headerCapture` and unknown fields.

## Background work and interruptions (C04–C05)

Owned navigation retains its30second default. `open(url,{timeoutMs})` / CLI
`open --timeout-ms` accepts explicit budgets up to300000ms for slow/heavy pages.
The outer transport deadline also covers CLI startup/mapping, with3seconds beyond
the requested navigation budget before optional transport grace; it does not guarantee that all requested time
reaches `goto` on a slow platform. Timeout remains an uncertain effect with the
owned lease retained; reconcile/close that exact tab before replay.

Slow CLI/VM profiles may explicitly set constructor `transportGraceMs` or process
environment `DEVAIAYE_TRANSPORT_GRACE_MS` (integer0..60000, default0). This adds
only to each outer transport deadline, preserving inner browser waits, predicates,
ownership and no-replay rules. It can extend failure latency; choose by observed
control overhead. On-demand doctor configuration reports the effective numeric
setting without environment secrets. Longer action, observer and collection
windows remain separate explicit budgets, not consequences of transport grace.

`startBrowserJob(tab,{id,functionCode,mode,ttlMs,maxResultBytes,...})` executes a
trusted caller function in the existing isolated world of an **owned disposable
target**. Function receives `{signal,report}`. This is not a sandbox for untrusted
code. `mode:"effect"` requires `acknowledgeImpact:true`; use a stable operation ID.
Default mode is a caller declaration of read-only intent, not enforcement.

Use `readBrowserJob(handle)`, `cancelBrowserJob(handle)`, `closeBrowserJob(handle)`.
Progress/result are bounded. Cancellation/TTL are cooperative requests: a blocked
event loop, ignored signal or spawned work can continue. Completed JavaScript is
not a verified application result; disconnect/cancel never implies rollback.
Preserve unknown effects and reconcile before retrying. Max8 browser jobs per
registry; TTL100ms–1h; result512B–256KiB. Timers can be throttled in background tabs.

For effect verification supply a meaningful `{selector,text}` postcondition when
starting. Its initial state is captured before launch in the same browser call.
`verifyBrowserJob(handle,postcondition)` can confirm only a completed job with the
same retained, initially-false contract and a source-matching current observation.
Failed/stopped jobs or missing/preexisting predicates remain unverified even when
the desired state is currently visible. This checks the selected transition, not
all side effects or exclusive causality in a concurrently changing application.

`recoverySummary({checkBrowser:false,maxItems})` reads bounded saved records;
optional browser checks require the original live connection and claims.
`createHandoff(tab,{reason,next,operationIds,checkpoints,ttlMs})` saves an expiring
source-bound handoff; `resumeHandoff(handle)` checks continuity/unresolved effects
without attaching, navigating or replaying. Local paths/caller notes may be private.
Detach attempts cancellation/close of saved own job handles; inspect unknown or
truncated cleanup results. Closing the owned tab destroys its document context.

## Input, upload, page tools and environment (C11–C12, C16–C17)

- `pickerInfo(tab,{selector})` distinguishes HTML file inputs, folder inputs and
  other controls; File System Access/OS chooser automation is not inferred.
- `uploadFiles(tab,{selector,files:[absolutePaths],expectedDocument,acknowledge:true})`
  stages bounded binary buffers and verifies file contents by default. Directory
  mode (`directory:absolutePath`) uses bounded staging and relative-path
  readback. A scoped page uses Playwright `setInputFiles`. The extension
  bridge also supports CDP `DOM.setFileInputFiles`. Keep the
  [upload handle](DIRECTORY_UPLOAD_LIFETIME.md) through the last read.
  The default limit is 4 MiB and the maximum is
  16 MiB. Explicit lists accept up to 20 files, directories up to 200 files
  and 1,000 entries. Links
  are rejected. Descriptor checks reduce races but do not defeat an adversarial
  local filesystem. Selection is not server receipt; folder event delivery is
  not qualified. Unknown directory outcomes retain a staged path for reconciliation.
- `dropFiles(tab,{selector,files,expectedDocument,acknowledge:true,postcondition})`
  sends a **synthetic** DataTransfer drop. The target must still be the
  same unique, enabled node when dispatch begins. On `ACTION_INPUT_BLOCKED`
  with `dispatch:"not-attempted"` inspect `targetDiagnostic.reason` and
  resolve the document, selector or source file issue before proceeding.
  Check the actual application result after a completed or uncertain effect.
- `editorText(tab,{selector})` reads exact text/selection. `mode:fill|type|insertText`
  requires expected before/after/document and explicit acknowledgement. No hidden
  normalization, clipboard replacement or framework editor-model mutation.
  For positional writes to contenteditable, read a single selection first and
  pass the complete `selection` as `expectedSelection`. It includes root and
  endpoint node IDs, child paths, local UTF-16 offsets and direction. Re-read
  after a rerender. Identical text at a different endpoint is a different
  selection. Selection checks cannot prevent a later focus race or prove a
  framework accepted the edit.
- `composeText(tab,{selector,phase:start|update|commit|cancel,text,...})`: native
  CDP composition with source/focus/text checks immediately before dispatch;
  requires `acknowledgeFocusRace:true`. Physical keyboard/IME and arbitrary rich
  editor behavior are not established by textarea qualification.
- `webTools(tab)`: discover actually exposed `document.modelContext` or legacy
  APIs. `invokeWebTool` requires origin/name/schema/args/expectedDocument,
  `inputEncoding:"object"|"json"`, acknowledgement and meaningful postcondition.
  No auto retry under a different encoding. Schema/tool advertisements are
  untrusted; invoking an arbitrary website tool is still a consequential action.
  Local fake-adapter tests do not qualify native WebMCP availability.
- `environmentScenario(tab,{changes,expectedDocument,acknowledge:true,acknowledgeReset:true})`
  applies selected viewport/media/locale/timezone/CPU/network emulation to an owned
  target. `restoreEnvironment(handle)` resets with connection/document/generation
  checks. Prior third-party overrides are not universally readable: result states
  `exactRestoration:false`; this is **reset**, not a snapshot of all prior state.
  Coordinate concurrent clients; handles are not a global browser lock.

## Debugging and observer cost (C10, C13–C15)

`authDiagnostics(tab,{storage:true,...})` combines redacted observed trace reasons
(blocked cookies/CORS/cache/SW) and optional main-origin storage counts. No secret
values or destructive clearing by default. Attribution and unseen traffic remain
unknown. `resourceUsage(tab,{includeHeap:true})` reports own Node memory, registries
and optional target Runtime heap; it does not measure all Chrome/GPU/OS resources.
Selected authentication request diagnostics distinguish the producing CDP session.
When a request reference is ambiguous or absent in available trace evidence, check
the selection state before interpreting HTTP authentication status.

**HIGH OVERHEAD / PRIVACY SCOPE:** `startCPUProfile(tab,{backend:"tracing",
acknowledgeCost:true,acknowledgeBrowserScope:true,...})` may start **browser-wide**
Tracing, including unrelated target activity. Use only with appropriate data scope;
no automatic fallback from denied target profiling. `backend:"profiler"` is a
conditional target-only attempt: the tested extension rejects that domain and
returns `PROFILER_UNAVAILABLE`. Both routes preserve recoverable handles on unknown
start outcomes. Browser-wide collection was not exercised on the user's profile.

`stopCPUProfile(handle,{output,maxBytes,chunkBytes})` saves a fresh hashed artifact
with stream/data-loss limits. Local file cap does not cap Chrome collection memory.
Keep unknown handles for reconciliation; explicit `abandonUnknown:true` discards
bookkeeping and **does not prove capture stopped**. Stop is not automatic rollback.
An unconfirmed target profiler stop keeps the slot occupied for this connection.
Reconcile the connection before starting another capture. Trace retention never
closes a stream during an active export. After the retention window, an explicit
abandon can release a stranded stream once the export has stopped.

### Finish CPU trace export cleanup

When the trace export reports unresolved stream cleanup, retain the returned
handle and export ID. Call `stopCPUProfile(handle,{finishExportId})` with that
original handle and ID. In MCP, send `stopCPUProfile` in the `dev` request, put
the original handle in `request.handle`, and put the ID in
`request.options.finishExportId`. Supply the same owned session and tab.
This attempts to finish cleanup for that export without starting a capture or
writing a second file. Omit `output` and `abandonUnknown`, and check the returned
stream cleanup state.

If a second export is explicitly refused, use the returned
`reconcileDebugStart(handle)` recovery to inspect the original registry entry.
A lost reply to the assignment can leave an export active. Its recovery
contains the exact proposed export ID needed to finish cleanup.

### Script sources and logpoints

`scriptSources(tab)` inventories bounded observed scripts. `sourceMapInfo` reads
provided maps or deliberately fetches a same-origin map via authenticated GET
(`mapURL`, `output`, `acknowledgeCost:true`). Relative script markers require a
script URL; flatV3 lookup is supported, indexed/custom maps are not universal.
When reading a selected script, pass `scriptId` and its `childSession` from
the inventory together. `childSession:null` selects the root session. Supplying
the ID of an already connected child to `scriptSources` limits the watch and
Debugger enable to that child. Inventory coverage remains bounded by the
provider and events available in that window. `ttlMs` sets the watch lifetime
from creation. `observationMs` requests a wait after enabling Debugger, up to
the remaining lifetime. Coverage includes the wait budget and provider expiry.
`watchCleanup` reports the close outcome separately from the watch state at
read. If closure is unverified, pass `watchCleanup.recovery.handle` to
`closeWatch` on the original connection. For the CLI, save that handle as the
`handle` field of an event-watch JSON file and pass the file to
`watch close --handle FILE`.
`setLogpoint(tab,{url,lineNumber,columnNumber,expression,ttlMs,acknowledgeExpression:true})`
runs a trusted expression in target code; values may expose private data and alter
timing. `readLogpoint(handle,{after,limit})` and `closeLogpoint(handle)` work across
CLI instances; save the actual `.handle`. Creation failure can also return a handle.

Offline entry points: `profile analyze --path FILE`, `source-map lookup
--request-file FILE`, `styles compare --request-file FILE`, `benchmark compare
--request-file FILE`. JSON input is bounded before full parsing. Profile summary
accepts native CPU profiles and supported trace profile chunks, including Wasm
frames when present. `maxSamples` limits the total sample IDs and, independently,
the total timing deltas across all profiles in a trace. A chunk joins its
header by process and profile ID, even when a different thread collected it.
Without a header the sampled thread is unknown. Trace sample IDs and deltas
are paired within each chunk. `firstTimingGap` identifies the first chunk with
unequal counts, using a one-based chunk ordinal. The timing summary covers the
contiguous prefix before that chunk. `unpairedSamples` and `unpairedDeltas`
count excess values separately. A header without samples has incomplete
coverage and `timing.state: "no-samples"`. The analyzer sorts sample
timestamps together with their original node IDs and attributes the elapsed
microseconds to the sample at the end of each interval. `nodeId` distinguishes
separate frames in a recursive call tree. Inclusive time follows explicit
parent or child links. Conflicting links and cycles produce an error.

`timing.profileWindow` checks declared native start and end timestamps in
microseconds. Reversed or malformed timestamps and samples past the declared
window produce incomplete coverage. Profiles without bounds report
`unavailable-undeclared`.

To keep independent trace profiles and the usable prefix before an invalid
timing interval or an identifiable malformed tree chunk, pass
`{"allowPartial":true}` in the profile options file. Coverage records the
first invalid sample index or tree chunk where available. An unusable profile
has kind `cpu-profile-summary-unavailable`. Global analysis bounds still apply.
For network trace explanations, an unavailable rejection count appears as
`coverage.rejected: null` and leaves read coverage uncertain.

Native CDP profiles may omit either sampling array. With zero sample IDs the
summary reports `no-samples`. Sample IDs without deltas yield
`unavailable-missing-deltas`. If both arrays provide timing for only a shared
prefix, the summary reports `observed-paired-prefix` and counts the excess sample
IDs or deltas. These states carry incomplete coverage.

## Fewer roundtrips and defensible measurements (C07, C18)

Existing `actOn` optionally accepts `observeAfter:{selector,...}` for a bounded
post-action read in the same native call. Cheap defaults stay small; fuller reads
require explicit full acknowledgement. Failed collection remains unavailable,
not a fabricated successful observation. Optional foregrounding is explicit.

Library `configureMetrics({enabled:true})`, `metrics()`, `finishMeasurement(...)`
and CLI `--measure` count actual native invocations/failures, elapsed time and
sampled own-process RSS. `compareExecutionRuns` requires the same fixture and exact
accepted output hash. Supply `finishMeasurement({fixture,acceptedOutput,accepted:true,usage})`
only after checking the actual result. For optional usage, choose `source` as
`caller-supplied` or `tool-receipt`. `usageEvidence` pairs each measured value
with that source. Conflicting counters, negative values and input labeled
unmeasured with a value are invalid. Legacy receipt-wide sources are identified.
Tokens/credits/model turns stay null unless supplied with
provenance; supplied billing data are unauthenticated, not calculated from JSON size.
One live accepted-output comparison reduced native invocations4→3; it does not
establish general speedup or billed-token savings. See the qualification receipt.

Large run-code payloads use the official CLI `--filename` input, avoiding Windows
argv limits. Temporary code is removed on return; OS failure can leave residue.
No transport retry after a timeout/unknown effect. All raw native/CDP calls retain
their real permission/effect scope; typed safeguards are not universal wrapping.

## 0.4.3 environment recovery

After navigation/reconnection, the old environment handle stays stale by default.
For a deliberately revalidated task-owned target in the same session/tab, call
`restoreEnvironment(handle, {acknowledgeUnknownReset:true,
reconcileTo:{document:currentDocument,connectionDocument:currentConnection}})`.
This resets only the handle's recorded settings to current browser defaults; it
does not restore unknown earlier overrides or establish effects on the old page.
Keep `remainingHandle` on partial results and `error.environmentHandle` if final
source validation fails. Navigation and CDP commands are not atomic; source is
checked before and after each reset and drift stays unknown, without replay.
Scenario creation/replacement/reset share a cooperative session environment lock.
`session inspect` includes it; existing explicit dead-owner `session unlock` also
supports kind `environment`. Unlocking bookkeeping is not effect reconciliation.

### Reader recovery and provider selection

`browser.representationInfo` needs an isolated CDP world. With a scoped
Playwright connection, start with `browser.readPage` and `visualContentHint:true`.
For frames use `browser.frameSummary` with `includeReadTargets:true` and
`browser.readFrame050`. These alternatives omit native frame identities.

The library normally owns reader cleanup. If a browser-transport error
contains an original `asset-reader` handle, use `browser.closeAssetReader`
on the same claim, session and document. Here `client` is the connected
BrowserAccess instance and `options` is an authorized browser transfer request.

```js
async function transfer(client, tabId, options) {
  try {
    return await client.downloadMediaAsset(tabId, options)
  } catch (error) {
    if (error.handle?.kind === 'asset-reader') {
      try { error.cleanup = await client.closeAssetReader(error.handle) }
      catch (cleanupError) { error.cleanupError = cleanupError }
    }
    throw error
  }
}
```

`closed:true` confirms removal. A missing or expired reader may instead return
`failure:'reader-missing'`. Do not retry the transfer on that evidence alone.

## Check the final form and file selection

* For `fillForm` the default `valueVerification:"observe"` reports the
  immediate observation. Choose `valueVerification:"require-match"` for
  dependent values. When more than one field operation is requested in this
  mode, `finalVerification` defaults to true. Enable it explicitly for one
  field. `finalDelayMs` defaults to the smaller of 180 ms and a fifth of
  the timeout. The final read waits for that interval after the writes.
  If the timer fires early, DevAiAye waits out the remainder. A late wake
  can exhaust the timeout and leave the result unverified. A point-in-time
  match cannot establish later persistence. Check `finalRead.state` and each
  field's last intended value and owner. A mismatch after a later write can
  stop the batch. Inspect the form before retrying. DevAiAye does not undo
  previous changes.
  The last write to a repeated locator determines its final expectation.
  Different locator descriptions remain separate checks. In a saved
  workflow, missing or conflicting required rows block dependent steps.
  Reconcile older checkpoints without this evidence before resuming.
* Treat `recovery.firstNeverDispatchedIndex` as a zero-based index into
  `results`. A null index can mean that the commands ran but the final
  values could not be established in time. Recheck the intended form on
  the original tab. Budget for field checks, the final delay and readback.
* A transparent field or ancestor can be part of a custom control.
  Verify its visible proxy and state. Only then consider
  `allowTransparentTarget:true` in that one field entry. Other fields,
  disabled and inert controls and hidden targets keep their own checks.
* A control named `getAttribute` or `parentElement` can shadow part of
  a form's DOM API. `FIELD_PROVIDER_NAME_COLLISION` stops an affected
  provider operation before it writes the field. Read `providerRecovery`
  and check previous writes. For an outstanding text input or textarea,
  use `fillMethod:"native-dom"` on that field only when synthetic input
  and change events fit the page. Check `nativeEvents` and the final values.
  A site can require real keyboard interaction.
* With `uploadFiles` a disabled input can stop dispatch. For ordinary files
  `settleMs` defaults to 180 and accepts 0 to 5000. It delays the readback
  without sending the files again. Check `metadataMatched`,
  `bytesMatched` and `selectionIntact`. Folder checks need browser support
  for a secure digest. Choose `verification:"metadata"` only if names, sizes
  and any relative paths suffice. Null byte evidence is inconclusive.
  `formContribution` is a preliminary check. Inspect application state and
  server receipt separately. Keep [directory handles](DIRECTORY_UPLOAD_LIFETIME.md)
  until reads have finished.
* `dropFiles` and `invokeWebTool` require one status element with a clearly
  unmet text condition before dispatch. `postcondition.textMode` defaults to
  `"rendered-equals"`. `"dom-contains"` explicitly permits hidden text and
  substring matches including “Not Saved” when looking for “Saved”.
  `postcondition.timeoutMs` defaults to 1500. For a transient UI choose
  `postcondition.stabilityMs` greater than zero and below that timeout.
  If the page changed or the outcome is uncertain, reconcile before replay.

## Repository response evidence

See [format and record eligibility](FIELD100.md#verify-an-archive-record)
before using an active count. For OAI-PMH `GetRecord` inspect `recordBinding` and `requestEvidence`.
Check the endpoint and metadata prefix as well as a matching identifier,
one record, valid identity and observed namespaced metadata. For list requests
check the date range, set and metadata prefix or a lone continuation token.
An empty token on an initial page and inconsistent size estimates carry
warnings. These are separate from the observed record count. A malformed continuation is `invalid`,
not evidence of an empty final token. Check `continuation.state` even when
`continuationDeclared` is false. No schema validation is implied.
