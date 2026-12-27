# Peer mechanisms: exact revisions, recovery and optional deeper inspection

DevAiAye0.4.33. Independently adapted from the pinned Playwriter/agent-browser
study in research/peer-tools-20261115/REPORT.md. Qualification and exclusions:
AUDIT074_VERIFICATION.json. No competitor runtime, private browser fork, new
extension, profile or permission is required. Methods are optional; no automatic
expensive fallback, mandatory full scan or new global policy gate.

Use `catalog --query TERM`, exact `schema METHOD` and the existing `dev`/`parity`
routes. Browser methods are library methods and `devaiaye_browser` action `dev`;
offline methods are `parity METHOD --request-file JSON` and `devaiaye_artifact`.
Registered capability is not proof of support in a particular Chrome or VM.

`verifyGuide074` checks the complete local guide file for a catalogue
method. To read the referenced section and its canonical content hash,
use [`readGuide`](../CATALOG.md#reading-guides).

## Exact snapshot revisions

`snapshotRevision074(tabId,{source:'aria'|'dom',selector?,maxItems?,baseHash?,
baseSnapshot?})` observes the selected representation through the existing collector.
`exchangeSnapshot074({source,documentKey,options,coverage,value,baseHash?,
baseSnapshot?})` does the same exchange for supplied local JSON. No claimed server
truth or completeness is added. Main-document collection does not include all
frames/virtualized records. Acquisition can be much larger than compact output.

The first response is full. Reconstruct with `reconstructSnapshot074({envelope,
base?})`; retain the returned `{hash,binding,value}`. Send that as `baseSnapshot`
to acknowledge the exact base across independent CLI processes, or use `baseHash`
with a still-retained in-process base. Never infer acknowledgement from having sent
a response. Lost, expired, malformed or differently bound bases select full output.
Navigation, source, options and coverage compatibility are checked; retained counts
are data, not a changing patch scope. Hashes establish consistency, not authenticity.

Patches are exact canonical JSON splices, with UTF-16 offsets explicitly declared;
bounded rolling-hash anchors can select several sparse changes when one contiguous
splice would be large. This is a compression heuristic, not semantic alignment;
the reconstruction hash still verifies the complete exact result.
falsy values, ordering and Unicode remain intact. The smaller complete envelope is
chosen, not a universal percentage threshold. Full/raw routes remain available.
Default supplied-data limit is2MiB and in-process retained store16MiB/32 entries.
A delta needs its base and is not independent complete evidence.

## Recovery and task diagnostics

- `dispatchExecutor074(tabId,{handle,operationId,operation,timeoutMs?})` joins existing
  executor073 results with caller-observed dispatch evidence. The provider does not
  expose daemon byte acceptance, so that field remains unknown. Inspect the original
  operation identity rather than replaying an unknown effect.
- `recoveryInventory074(tabId,{maxFrames?,observers?})` records current connection,
  document, bounded frames and explicitly supplied owned watch handles.
  `compareRecoveryInventory074({before,after})` explains changed/stale/unknown and
  needs-rearm. Matching labels are observations, not continuous identity or proof
  that a previous action completed. Include all intended observers on both
  sides. Review omissions, new generations, unknown state and dropped events
  separately. An absent handle does not prove that the watch stopped.
  No settings, watches, actions or permissions replay.
- `taskFaults074({action:'start',taskId,...})`, then `read`/`stop`, enables bounded
  task-correlated transport-error observations in this BrowserAccess instance.
  No global exception handler or background polling is installed. Library helper
  `createFaultTracker074().track(taskId,promise,state)` can track explicitly supplied
  late rejections; it rethrows the original error. Separate CLI invocations do not
  share this in-memory tracker. MCP/library instances can retain it.
- `trustEnvelope074({content,source,taskId?})` retains supplied JSON under explicit
  untrusted-content provenance. The label is not authentication or injection immunity.

## Cooperative shared screencast

`diagnoseSharedCapture074(tabId,{})` is a passive suitability description.
`startSharedCapture074(tabId,{owner,format?,quality?,maxWidth?,maxHeight?,
everyNthFrame?,maxBytes?,ttlMs?,foreground?,firstFrameMs?})` explicitly starts optional capture. It has ongoing
CPU/bandwidth/memory overhead. Cooperating consumers in the same connection request
identical settings; conflicts are rejected rather than silently increasing cost.
`readSharedCapture074(handle,{})` returns the latest retained base64 frame and loss/ACK
counters; `stopSharedCapture074(handle,{})` releases only its owner. Their `dev`
requests supply `tabId` and top-level `handle`, so independent CLI/MCP invocations
obtain the same-target claim through the normal dispatcher. Accepted requested
settings are not a measurement of actual effective frame rate or dimensions.

The final owner sends one serialized stop. Owner expiry releases its participation;
last-owner expiry attempts stop. Late/failed start or stop remains unknown and is
not retried automatically. Other debugger consumers are outside this registry.
Suspended/destroyed connection documents or hung commands can prevent timely cleanup.
Retain handles and cleanup evidence; capture frames may contain sensitive page data.
`foreground:true` explicitly requests activation/focus inside the capture start;
the default changes no focus. Optional first-frame wait is bounded to2s. It is a
diagnostic opportunity, not a guarantee of rendering. The current Windows run
qualified ownership, start/stop and separate CLI read/stop, but Chrome reported
`visibility:false` and delivered no image, even with requested activation. Read
results expose visibility, frame/ignored-session/ACK counters and `frameState`.
Do not equate local `active` with observed image delivery. Existing one-shot
`captureParityVisual`/`annotatedCapture073` remain explicit alternatives.

## Source windows, owned pauses and nested frame diagnostics

- `sourceWindow074(tabId,{scriptId,childSession?,expectedSha256?,startLine?,lineCount?,contains?,
  maxMatches?})` reads by exact current script ID, returns source hash/document key
  and numbered lines or literal-search hits. Long lines and selection are explicitly
  bounded. CDP acquires full source before the local byte bound. Duplicate URLs do
  not select a script. Carry the exact `childSession` from the script inventory
  alongside the ID. `null` selects the root. The raw CDP route remains available.
- `startPause074(tabId,{scriptId,scriptSha256,documentKey,lineNumber,columnNumber?,
  ttlMs?,mode?,captureMaxFrames?,captureMaxProperties?,includeGlobals?})` arms a
  bounded-lived own breakpoint in reviewed root-session source. Retain `.handle`. Default
  `mode:'capture'` collects a bounded scope snapshot inside the extension listener,
  then resumes only the still-exclusively-owned pause and removes its breakpoint.
  This avoids requiring another Playwright request while the target is paused.
  Default collection budget is1.5s,5 frames/50 properties total, globals omitted;
  incomplete collection remains explicit. Global scope is available on request.
  `mode:'manual'` is experimental: keeping a target paused can block this provider's
  further run-code requests until cleanup. It was not qualified as a working live route.
  `readPause074(handle,{maxFrames?,maxProperties?})` preserves separate scopes and
  descriptor/getter metadata, without invoking getters or evaluating arbitrary code.
  Per-field string truncation flags distinguish retained prefixes from full values.
  Capture results are retained as `state:'captured'` with `.capture`; no live pause
  is implied by reading that snapshot. `resumePause074(handle)` resumes only a pause attributable exclusively to this
  owned breakpoint; `closePause074(handle)` removes the known own breakpoint.
  Foreign/ambiguous pauses are never resumed. TTL cleanup is best effort; a lost
  breakpoint-install reply with no identifier can leave cleanup unknown. No full
  script re-execution or editing fallback exists. Use `handle` in the dev wrapper.
- `nestedActionability074(tabId,{frames:[CSS,...],selector})` samples a unique
  same-origin light-DOM frame chain and target center, projects axis-aligned scale
  and borders and checks parent hits. Inaccessible frames/rotation/ambiguous nodes
  remain explicit. Label association is reported, not an actual click test. This
  is point-in-time geometry, not all-point actionability or business-record identity.

## Experimental CDP WebMCP provider

`openCDPTools074(tabId,{ttlMs?,maxBytes?,maxEventBytes?,discoveryMs?})` probes the
actual domain through the current authorized debugger. Explicit method-not-found
becomes `unsupported`; other failures remain cause-unknown. It never enables flags.
The implicit event limit is the smaller of the total capture limit and 1 MiB.
Keep `.handle`; `readCDPTools074(handle,{maxTools?,maxBytes?,includeSchemas?})`
returns selected metadata and exact registration references with opaque `toolId`,
frame loader identity, registration revision and descriptor digest. Refresh
references produced before 0.4.65 via `readCDPTools074`. Root-session scope and incomplete
observation windows are disclosed; child debugger sessions are not followed.

`invokeCDPTool074(handle,{reference,args,postcondition,acknowledge:true,operationId})`
validates the retained schema, exact registration/frame and arguments before one
invocation. The independent postcondition selects the main document and does not
prove causation or durable server commit. Tool hints/descriptions grant no rights.
`readCDPInvocation074(handle,{operationId})` reconciles retained invocation state;
`cancelCDPInvocation074(handle,{operationId,acknowledge:true})` requests cancellation,
which is not rollback. It checks the active watch, original source and the
operation's retained invocation ID before sending. A failed source check reports
`phase:'webmcp-source-check'` and `dispatch:'not-attempted'`. One request is sent
per operation, including when its acknowledgement is lost. Unknown replies are
never automatically re-executed.

For cancellation, `cancellation` reports the request state and
`originalInvocation` reports the last observed state of the invoked operation.
Error projections keep both in `webMCPInvocation`. Read the original invocation
receipt before retrying or deciding whether it reached a terminal state.
Name-only catalogues report observed, retained and returned registration examples
under `coverage.nameOnly`. The overall truncation flag covers omitted examples as
well as omitted exact references.

`closeCDPTools074(handle,{})` removes only owned observation listeners, does not
disable a shared CDP domain, cancel pending effects or claim rollback. Detach also
attempts cleanup of this client's retained watch handles. For up to 60 seconds
after close, expiry or observed navigation, `readCDPInvocation074` can read a
terminal response already recorded by the original watch. It requires the same
connection, session, current claim generation, original-source handle and
operation ID. `sourceState:'historical-document'` identifies this result as a
record of the original document. Pending results have unknown effects.
Expiry/navigation can end observation without ending tool effects. Event capture bounds can lose output and
must report that loss; increasing output limits cannot recover previously rejected
events. Prefer existing JS WebMCP routes where those fit; provider selection is explicit.

## Guidance and outcome evaluations

`verifyGuide074({id:'browser.EXACT_METHOD',runningVersion?,expectedGuideHash?})`
reads the actual package/RELEASE and package-local guide selected by the catalogue.
It accepts the package guide layout, including nested paths under `docs/`,
and hashes the bytes on disk.
It reports file identity and observable mismatches; absent guide version remains
unknown, and a supplied running version is not process attestation.
`guidanceProvenance074` compares supplied provenance records without granting trust.
`evaluateOutcome074({scenario,requiredFidelity,routes:[...]})` keeps independent-check
results, fidelity, attempts, actual bytes and optionally measured tokens together.
Bytes are never converted to invented model tokens. Caller-provided check quality
is not independently certified. These helpers are optional, not a benchmark daemon.

For an owned capture, check the per-target cleanup result of
`closeOwnCaptures074(tabId)` before reacquiring. A missing capture in a
partial inventory cannot establish that the previous capture is gone.
