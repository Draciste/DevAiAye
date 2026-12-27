# Navigation outcome and recoverable diagnostics output

For verification response headers, localized interstitials and passive
follow-up, see [Verification evidence](VERIFICATION107.md).

If the later document read fails after a successful goto, `open` retains the
response and reports `snapshotState: "unavailable"`. Read the current document
on the same owned tab if the provider still has it. `targetAccess:
"provider-page-lost"` identifies an observed loss of the original Playwright
Page. Inspect the saved attempt with `navigationStatus072({includePage:false})`.
The receipt leaves native tab state and task success unverified.

When `goto` returns, the attempt is recorded as `commandOutcome: "completed"`.
Response status, URL, service-worker flag and the `Retry-After` header are read
independently. A failed or unavailable accessor leaves the available fields intact
and produces a bounded `metadataWarnings` entry. A response may have `status: null`
or `urlHash: null` when the corresponding observation could not be used.
If goto fails, a unique 4xx or 5xx Page response for that main-frame GET can
be retained as `same-page-navigation-event`. An observed loss of the original
Page can also retain a uniquely correlated 2xx event. It can follow up to 12 linked
redirects originating at the requested URL. The optional `redirectCount`
describes that chain and the status applies to the original attempt record.

When the original claim changes after the navigation command returns,
`OPEN_CLAIM_CHANGED_AFTER_NAVIGATION` carries the original receipt and its persistence status.
`navigationDispatch: "command-completed"` refers to that command. Any later
browser work requires an independently verified claim.

DevAiAye0.4.31. Research/peer handoff: research/navigation072-20261115.
These are optional diagnostics, not a new browser engine or automatic gate on
every read. No automatic navigation retry, challenge solving, security setting
change or HTTP fallback is introduced.

## On-demand status

`browser.navigationStatus072(tabId, {requestedUrl?, includePage:false,
goalSelector?, full:false, maxBytes:1048576})` correlates the current observation
with the owned or borrowed claim and its original navigation receipt. A scoped
Playwright connection can sample the claimed Page with `includePage:true`.
Native tab and CDP frame data are collected on connections that support them.
Navigation Timing can supply the current document's HTTP status when the timing
entry matches that document's URL.
If an identity, native-tab, frame-tree or requested page sensor is unavailable,
`coverage.currentObservation` identifies the failed sensor and the validated
receipt remains available as historical `attempt-only` evidence. Inspect the
same tab to obtain a current reading.
A disagreement between acquired identities raises `NAVIGATION_SOURCE_CHANGED`.
`navigationSourceChange.stage` identifies where correlation failed and
`navigationSourceChange.attempt` retains the original attempt's assessment,
including recorded status and Retry-After where available. A replaced claim
raises `CLAIM_CHANGED` and withholds the attempt and continuation evidence.
`includePage:true` adds bounded DOM hints, including visible warning or
verification candidates. `goalSelector` independently checks the CSS selector
in the sampled document and reports incomplete work if its budget is exceeded.
One match needs positive layout area and passes the CSS visibility check before
the goal is observed. For an explicit open shadow tree, supply
`goalShadowPath:["#outer-host","#inner-host"]` alongside the selector. Each
path step must identify one host with an observable open root. See
`coverage.goal` for scope. For a child document, use `frameSummary` and
`readFrame050`. Goal observation and main-document HTTP status remain separate.
`contentGate.originalAttemptAccess` distinguishes a recorded challenge, a
checked response without the challenge header, and an unestablished result.
`contentGate.goalConflict` records a visible target alongside a page warning
candidate. `full:true` warns before acquisition and preserves available native/frame/
document data up to maxBytes (1 KiB..16 MiB). No raw
trace, other-profile inventory or native browser UI capture occurs implicitly.
CLI/MCP: developer route with method navigationStatus072 and selected tab/options.

Separate fields are navigationOutcome, contentGate and taskPostcondition.
A browser error document is not a specific TLS/HTTPS-First/adblock diagnosis.
Complete tab/DOM, HTTP200, a password field, empty text or a keyword is not task
success. Legitimate about:blank, framesets and SPA shells stay distinguishable
from confirmed native error documents. DOM statements cannot attest native UI.
Native security dialogs may be outside DOM; use existing appropriate UI/handoff
capabilities when required, preserving actual consent and security boundaries.

## Per-attempt receipt

`BrowserAccess.open` retains existing navigation compatibility fields and adds
navigationReceipt, navigationReceiptPersistence and taskPostcondition:not-checked.
Its receipt contains session, tab, connection, creation/attempt, UTC timestamps,
normalized URL hashes/origins, returned document and main-response status when
observed. It is saved privately as navigation-TAB_ID.json in the own session.
No new GET is made to collect the metadata; only the performed goto is observed.
Failure of local receipt persistence does not trigger a second navigation.

The status method loads this local receipt on demand. Session/connection/creation,
document and URL are checked; foreign, malformed, old, unreadable and
request-mismatched receipts remain explicit. The returned goto response and later
document snapshot are separate observations: even equal URLs do not prove that
the response belongs to the current document. Its status remains
`recordedAttemptStatus`; it cannot override the current document's timing status.
If either document observation is unavailable, the assessment is
`attempt-only`. Its `snapshotState` tells whether a usable snapshot was recorded
after goto. An observed disagreement with the current document is
`document-mismatch`.
Missing, zero, unsupported or failed timing yields unknown. The frame/loader and
document are rechecked, but this is not an atomic snapshot. Same-document SPA
changes and XHR/fetch outcomes are outside the main-document timing status.
A caller-supplied receipt option is an assertion, not proof of authenticity.

On the scoped Page path, `navigationOutcome.originalTransport` exposes the
recorded original status with its scope when available. `transport` reports
the current sampled status separately. The original observation may explain a
failed or rate-limited attempt even if current access is unknown. A readable
shell or maintenance notice does not establish a task goal.
Files and page values remain untrusted even if their source is labelled.

Observed 401/403/404/429/5xx are transport outcomes; a 200 login/consent/challenge
page still needs content/postcondition verification. Available Retry-After is
retained with truncation and seconds/HTTP-date/unparsed metadata. HTTP-date accepts
IMF-fixdate, rfc850-date and asctime-date. The attempt's recorded finish time is
the reference for a two-digit year. This observation schedules no wait or retry.
An announced UTC leap insertion has `leapSecond: true` and
`unixMapping: next-posix-second`; the original header remains available.
The header describes the
recorded attempt, including `attempt-only` assessments. Applicability to the
current document is unknown. A failed header read yields `read-failed`, and an
unsupported accessor yields `unavailable`. Legacy receipts with no recorded
header read retain `not-observed`.
A download-shaped navigation
exception is only a candidate until an existing download observer/file receipt
provides evidence. Failed navigation codes can match an unreachable URL only
partially; no invented frame/loader correlation or culprit.

## Command error versus missing result

Transport errors retain conservative effectUnknown and no-auto-replay semantics.
commandObservation additionally records whether a complete validated JSON object
envelope arrived at child exit, whether it reported an error, a bounded anchored
navigation error code/operation and exit/transport facts. Timeout, invalid UTF-8,
overflow and an unfinished child cannot become a delivered result merely because
stdout began with JSON. A nonzero success-shaped object is still a failed call.
Error text remains an untrusted provider report; stderr prose and page-result
content are not promoted into navigation exception evidence. OPEN_NAVIGATION_UNCERTAIN
retains this metadata and the receipt through CLI/MCP projections.

## diagnostics --output and cursor recovery

`diagnostics open|read|close --handle FILE --output NEW_FILE` supports the common
exclusive CLI JSON output contract. Collisions and invalid/unwritable destination
paths fail before observer read/close. Existing full mode retains full diagnostic
events locally; compact remains best-effort projection, not equivalent fidelity.

For exported reads, HANDLE.diagnostics-pending.json retains the received page,
original handle/cursor and mode. Valid output is written before advancing the
handle cursor; checkpoint removal follows successful publication/persistence.
An output failure leaves the retained page available for explicit export to a
fresh path. If the artifact was saved and cursor persistence is unconfirmed,
inspect the existing artifact and the saved handle first. A confirmed recipient
can acknowledge the exact retained page using the receipt's page ID and cursor.
If the cursor commit is already recorded, use the same handle to recover the
saved export receipt. Explicit export to a fresh path can write a second copy
of the retained page before cursor commit. Invalid or partial checkpoints
require inspection.

A matching stdout read repeats a retained page and supplies its ID and cursor
for explicit acknowledgment. Repeating the last exact ACK returns
`already-acknowledged` and preserves any newer waiting page. Close refuses a
pending checkpoint, saves intent before dispatch and records the terminal
closure in the same handle. The close receipt survives a stdout delivery
failure. Repeat close with that handle to recover it. An empty terminal read
reports closure or reset with no page to acknowledge. The file export returns
its output path and saved cursor. [Current diagnostics CLI](UPDATES078.md)

Unknown or unsupported --output combinations, including help/version, are rejected
explicitly rather than silently ignored. Some commands use output for their own
artifact type instead of this JSON contract; consult exact help. This is scoped
crash/error recovery, not a filesystem-wide transaction, power-loss guarantee,
unbounded retention or protection against a hostile local writer.

Verification and exact platform limits: AUDIT072_VERIFICATION.json.

## PDF handoff

A `pdf-response-observed` receipt concerns the original request. Even after
a successful navigation, the actual bytes and readable page remain unverified.
Use `catalog --recipe read-pdf-text` and [the page reader](ARTIFACT059.md)
with the authorized original. Preserve separate evidence for the viewer tab,
the local file and any OCR step.
