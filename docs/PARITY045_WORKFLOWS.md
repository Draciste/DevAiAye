# DevAiAye 0.4.5: everyday browser work and optional test tooling

Use the existing authorized Chrome profile for normal work. All new browser methods are already mixed into `BrowserAccess` and registered in the `dev` dispatcher. No extra Chrome extension, account, global MCP registration or cloud service is required. Historical evidence: PARITY045_VERIFICATION.json (local project material). Proposal mapping: IMPLEMENTED.json (local project material).

## Discover and use

<a name="accessibility-audit"></a>
<!-- guide: ACCESSIBILITY_AUDIT -->

### Accessibility audit

`auditParityAccessibility` checks the claimed Playwright page and its eligible
frames. A caller holding an authorized Playwright Page can use
`auditAccessibilityPage` from `tools/parity-artifacts.mjs` with the same options.
Both use the locked Deque axe-core browser bundle through the selected Playwright
evaluation route. Partial results are combined locally and never passed to
another page. The audit opens no helper tab and does not change CSP settings.

This is a high-cost diagnostic. Use a scope when it answers the question:

```json
{"method":"auditParityAccessibility","options":{"acknowledgeCost":true,"include":["main"],"requireAllIncludes":true,"profile":"wcag-2.2-aa"}}
```

Omitted or empty `include` and `includeShadowPaths` select the page. A scope
receipt gives match and active counts. A missing or inactive scope makes a run
partial, or stops it with `requireAllIncludes:true`. A valid selector the
installed axe engine cannot interpret has its own diagnostic. Select an open
shadow root with `includeShadowPaths:[["#host","#scope"]]`. Each intermediate
host must be unique. A document or frame change makes the evidence unavailable.
`requireStableContent:true` also requires the bounded observation to detect no
DOM mutations through the source check. Ordinary runs report a snapshot.
Inspect `state` before using the verdict in a dependent step.

Coverage rows identify each attempted frame, its URL and observed document identity.
Own axe state on a page or child frame is preserved and reported as unavailable
for that document. Compact results retain rule tags, counts, sample targets and
manual checks. A fresh `output` path selects a raw axe artifact with coverage
metadata. Use `detail:"compact"` for a smaller artifact or `detail:"full"` for full
axe result details. `maxBytes` limits the compact UTF-8 response and the
requested artifact. The receipt reports intermediate assembly size separately.
`maxFrames` and
`maxCollectionBytes` bound the traversal and partial results. The engine can use
more memory while evaluating a frame.

The advisory review includes cues for [tracked axe-core behaviors](https://github.com/dequelabs/axe-core/issues/5603),
such as unresolved same-page fragments, an active modal with frames, duplicate
frame names supplied through ARIA, and ARIA grid header coverage. Review cues
preserve the underlying axe result. Use `observeAria` for a separate role or
name observation and verify focus or keyboard activation in a disposable,
authorized context with `routineAction`, observation and `captureParityVisual`.
Visual text alternatives, canvas content and closed shadow roots may require
manual assessment. `doctor` reports the pinned, locked and installed axe-core
versions and browser bundle presence. `doctor` with `versions:true` also reports
the copy resolved by Lighthouse.

<a name="parity-basic-use"></a>
<!-- guide: PARITY_BASIC_USE -->

### Using the other parity tools

Run `node tools/devaiaye.mjs schema` for a compact list, or `schema fillForm` for one input schema. The same schemas validate the new direct methods; identity, data-size and cross-field checks remain authoritative. These are input contracts, not a promise that every provider supports every method or a complete output-schema catalogue.

For `fillForm` the default `valueVerification:"observe"` reports the
immediate observation. With `valueVerification:"require-match"`,
`finalVerification` defaults to true for multiple operations. Enable it
explicitly for a single field. Check `finalRead.state` and each field's
owner and last intended value before retrying. Previous writes can persist.
See [final form and file checks](COMMUNITY030_WORKFLOWS.md#check-the-final-form-and-file-selection).

Browser requests use the existing explicit session and claimed target:

```json
{"method":"routineAction","options":{"kind":"hover","target":{"role":"button","name":"Details"}}}
```

Pass this as `node tools/devaiaye.mjs --session OWN dev TABID --request-file request.json`. Use `options` for tab methods and a saved `handle` plus `options` for lifecycle methods; inspect the selected contract. The existing operation journal records uncertain effects: reconcile before replay. A delivered input is not proof of application/server success.

For an ordinary click, use `kind:"click"` with an explicit target. Its receipt
reports the input command and `applicationPostcondition:"not-checked"`; inspect
the resulting state when the task requires it. An uncertain effect must be
reconciled before any retry.

For offline PNG comparison, extracted-record validation or run manifests use `parity METHOD --request-file request.json`. No browser attaches. Output artifacts are local and exclusively created.

PNG comparison runs in a bounded worker. It accepts regular files reached by
local paths without symbolic links or junctions. `maxPixels` and `maxBytes` are
input/output limits. An independent estimate of working memory can reject a
comparison before decoding, even within those limits. Compare smaller captures
or regions when `VISUAL_COMPARISON_MEMORY_LIMIT` is returned.

Optional stdio MCP: `node tools/devaiaye-mcp.mjs`. See [CATALOG.md](../CATALOG.md) for the current facade tools and bounded result retrieval. Nothing registers itself globally. Browser attachment and target claiming are explicit; normal server shutdown detaches its owned connections. An operation may already have completed even when its result cannot be delivered, so inspect its receipts rather than replaying it.

Use one stdio process for a trusted local operator. Sessions are coordination
labels and share the process's authorized browser capability. A host serving
different principals needs separate authorized processes, browser profiles,
tokens and state with an independently enforced access boundary.

## Implemented scope

- P01 routine pointer/keyboard/history actions: `routineAction`.
- P02 deliberate JavaScript-dialog disposition and bounded dialog/popup observation with explicit claims. Native OS/security dialogs are outside this interface.
- P03 ordered form stages with per-field outcomes and no automatic submission.
- P04 bounded target finding, scope/depth/role/name/box filters and existing source-bound references. `routineSnapshot` reuses `observe`; it still collects before truncation. DOM role/name approximation is not the full accessibility tree.
- P05 lazily discoverable shared input schemas, CLI/library and optional official-SDK MCP adapter.
- P06 viewport/element/full-page PNG capture, masks, animation/caret controls and local pixel comparison with environment checks.
- P07 deterministic JSON Schema validation that preserves raw extracted values and provenance; no invented repairs.
  Library callers await `validateExtracted(request)`. Caller-provided draft 7
  schemas compile and validate in a worker with a two-second deadline.
  `EXTRACTION_VALIDATION_LIMIT` means the validation result is unavailable.
- P08 scoped expiring request mocks; bounded closed-world GET/HEAD HAR replay in an explicitly disposable provider, without live fallback.
- P09 linked local run manifests, owned Playwright action trace and explicit local Trace Viewer. Trace ownership survives separate CLI client processes; uncertain stop/export requires reconciliation.
  `openLocalTraceViewer` returns a local URL for one selected Playwright ZIP.
  The caller opens that URL while the invoking process is still alive. The CLI
  stays in the foreground until expiry or interruption. Use
  `closeLocalTraceViewer` with the returned viewer ID in the same MCP or library
  process to end it earlier. The default lifetime is five minutes. The default
  ZIP and aggregate decoded limits are 256 MiB each. Preflight also caps each
  decoded entry at 128 MiB, entry count at 12,000, an individual metadata read at
  16 MiB and elapsed validation at 15 seconds. Increase `maxDecodedBytes`
  explicitly for a larger legitimate archive within the per-entry limit.
  Browser parsing and rendering have separate memory costs. Keep the URL local.
  For lighter action traces, select fewer of `screenshots`, `snapshots` and
  `sources`. The stopped trace receipt reports elapsed time and final ZIP bytes.
  Trace recording uses the legacy connection page. The scoped Playwright Pages
  provider refuses it before reserving a trace. For trace files destined for
  the viewer, choose a `.zip` output and pass the returned physical `output` path.
  `maxBytes` applies after Playwright creates a temporary ZIP. Set
  `retainOversized:false` to remove a confirmed oversized temporary trace.
  On uncertain stops, inspect the recovery receipt and its temporary location.
- P10 maintained axe accessibility audit and bounded heap capture with shallow summaries. Existing extension Chrome does not expose HeapProfiler; use the separately selected caller-owned Chromium adapter in an isolated test context. There is no automatic second browser or retainer/dominator analysis.
- P11 selected-origin/key storage and explicit text clipboard operations. Storage cleanup restores only the still-matching owned value; no user cookies/authentication exports or implicit account copies.
- P12 private local package/launchers and an explicit disposable Playwright provider for supported Chromium/Firefox/WebKit installations. This is a smaller testing interface, not a full interchangeable BrowserAccess backend. WebKit is not Safari.

For routine actions see [field checks](FIELD100.md). For files see
[local artifact inspection](ARTIFACT059.md). For disposable state see the
[controlled test operations](#controlled-test-operations) below.

## Welcome lifecycle

`attach` records its newly created extension welcome page by tab ID, document ID, session and nonce. Normal `detach` schedules closure only for that exact owned document after its connection disappears. Another connection or a replaced/reused tab is never inferred to be ours. The receipt says scheduled, not independently verified closed. If ownership/status is unavailable, no tab is closed.

Use `detach` in a library `finally` block. A CLI command ending is not the end of its persistent browser session: run the explicit `detach` command when the task ends. Raw upstream CLI callers do not acquire this lifecycle automatically. Abrupt process/browser termination or a missed detach may leave a welcome requiring evidence-based reconciliation; do not sweep all welcome URLs. Existing unrelated tabs and other agents' connections are preserved.

## Installation and costly paths

This directory now has a private package manifest and `bin/` launchers. In a separately unpacked authorized local copy, run `npm run setup` to install lockfile-pinned runtime dependencies; create `bridge.config.json` from `bridge.example.json` only if absent, then configure the authorized existing extension using README. The package deliberately excludes local session state, credentials and installed node_modules. Selected public research/verification material is included; source-checkout-only history and tests are labeled accordingly. No publication or global installation was performed.

The portable test provider is opt-in. See `node tools/portable-launch.mjs help` and [portability](PORTABILITY.md). Installed executable paths alone do not prove usability; no managed browser is downloaded implicitly. Full captures, axe, action traces and heap snapshots can be expensive or contain private data. They require explicit selection/acknowledgement and are never a silent fallback. A byte bound is not a guarantee of bounded renderer peak memory.

The present release adds Windows Chrome evidence only. Prior Linux/macOS receipts remain version-specific; new features are not retroactively qualified on those platforms. Clipboard permission behavior, beforeunload/popup races, broad site coverage, Firefox/WebKit and deep retained-object diagnosis retain their documented limits.

Same-name attach must refuse an existing upstream registry entry rather than silently replacing another connection. An uncertain registry or stale record requires reconciliation/new unique session, not automatic stop or deletion. Raw upstream clients do not participate in the cooperative attach lock.

## Repeated image samples

Give `local.compareVisual` two additional local PNGs in
`stability: {baselineRepeat, currentRepeat}`, captured under the same
conditions at each state. Use four distinct files. An optional
`stability.region` takes integer `x`, `y`, `width` and `height` in image pixels.
The regular diff still covers the full image. The region counts exact RGBA
changes only where both pairs agree internally. Motion is reported separately.
If all observed differences move, the region is inconclusive. A repeatable
change elsewhere does not establish a specific business outcome. Use a
separate state check and inspect the region that matters.

Test keyboard access with Tab, Shift+Tab, activation and focus return after
closing a dialog. Accessible names or an empty axe finding list cannot prove
that a keyboard user can complete the task.

A capture that returns PNG bytes after its capture deadline is refused
before output publication. Check source, budget and viewport state before
another capture.

## Controlled test operations

Use a disposable context for mutations. Check `testStateCapabilities`
before a scoped `testStorage` or `testClipboard` operation. Bind the origin,
operation and, for storage, the key. Restore only values still owned by the
test. `startTestMock` changes network behavior. Check `listTestMocks`, remove
the matching ID with `removeTestMock`, then repeat against the real response.

Use `findTargets` to inspect candidates. `targetCode` is an internal library
mechanism and requires trusted code. For dialog watches, inspect
`dialogStatus(handle)`. Only use `resolveDialog` for an authorized decision
with the matching sequence number and action. Preserve unsaved work. Release
the watch via `closeDialogWatch`. Use `closePopupWatch` for the corresponding
popup handle. Releasing a watch does not establish that the tab closed.

Keep the handle from `startParityActionTrace` for `stopParityActionTrace`.
Choose a fresh local output and acknowledge the cost. `captureParityHeap`
is a separate recording. Protect both files as potentially sensitive.

## Check a screenshot before sharing it

`captureParityVisual` accepts a `mask` array of selectors. If exactly
one customer name and two account IDs must be covered, supply
`mask:["#customer",".account-id"]` and `maskCounts:[1,2]`. The count order
must match the selectors. Check `maskCheck.selectors` for the observed
counts, geometry issues and uncovered pixels.

The default `maskPolicy:"report"` can save a PNG with a warning. Choose
`maskPolicy:"require-covered"` to withhold publication unless the sampled
geometry is stable and all measured rectangles have opaque mask pixels in
the final PNG. A missing match, out-of-frame box, text overflow, exhausted
budget or unavailable pixel check can withhold the image. Count all copies
you expect. Other frames, repeated text, effects and surrounding content
still require a visual review. Use a fresh path. A rejected request cannot
certify a file left by an earlier call.

If a named control shadows the browser overlay's geometry method,
`mask-provider-name-collision` stops capture in either mode. Select a
verified enclosing container that covers all sensitive content and repeat
the strict check. Never drop the mask to recover a screenshot.

Element capture may scroll. If `scrollChanged` is true, observe the viewport
again before any coordinate-based action. For responsive sweeps inspect
`assessment.landmarks` separately from run completion and viewport recovery.
For media check `assessment.source` and actual playback evidence on the
target browser. A populated player can still have an unsupported source.
