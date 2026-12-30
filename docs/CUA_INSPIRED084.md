# Disposable tests and recoverable workflow evidence

The new routes are opt-in and use the existing CLI and MCP entry points.
Inspect their exact inputs with `devaiaye schema local.METHOD` or
`devaiaye_schema`. Invoke a local method with
`devaiaye parity METHOD --request-file ABS_JSON` or `devaiaye_artifact`.

## Independent test outcomes and Stop

`local.listDisposableScenarios084` lists the fixed Kanban, canvas and booking
fixtures. `local.runDisposableScenario084` requires `disposable: true` and runs
the selected fixture in its own local headless browser and worker. The page
uses fixture data and blocks page network requests. Install the selected
engine's Playwright browser first. `deceptive` mode exercises a success label
with a missing effect. The receipt reports observed state, the label and cleanup
separately.

For an interruptible programmatic run import `startDisposableScenario084` from
`tools/portable-provider.mjs`. It returns `status()`, `wait()` and an idempotent
`stop()`. Stop addresses only the worker and browser launched for that run.
The portable CLI also accepts Ctrl+C during an owned scenario:

```text
node tools/portable-launch.mjs scenario booking chromium deceptive
```

Launch and execution have separate time allowances. A cleanup timeout is visible
in the result. For a normal attached browser use the existing cooperative batch
controls instead.

## Reading and exporting a run

Pass an absolute batch checkpoint directory to `local.readWorkflowRun084`.
Use the response's `revision` and `nextOffset` to page a stable view. If the
checkpoint changed, restart at offset zero using the new revision. Pass a
revision and optional `waitMs` at offset zero to wait for a newer checkpoint
without refreshing the page or replaying previous actions. Completed runs return
immediately. Paused, partially complete and otherwise resumable runs can wait
for a newer revision. An unchanged result reports whether it reached the
deadline or the run was already completed. The view represents persisted checkpoint
milestones and can omit intermediate events. The reader briefly retries a
checkpoint replaced during its read. Persistent contention is reported as
`LOCAL_JSON_CHANGED`.

`local.exportWorkflowReplay084` copies only explicitly supplied files into a
fresh evidence-bundle directory. Each entry specifies `id`, absolute `path`,
`kind` and a checkpoint `stepId`. Pass `expectedRevision` from an earlier view
to require that snapshot before any output is created. The manifest records the run identity,
revision, reconstructed timeline and caller-provided step association. Use the
existing `local.verifyEvidenceBundle` method to check the copied content.
To require a match to a local step result, give an entry a `resultPath`.
For example, `["text"]` checks the supplied file against the UTF-8 bytes
of the recorded text before publication. A trailing newline changes the bytes.
An entry without that path only declares an association. Recheck the manifest
and revision against the local run. To test a different run against the same
expectation, use [compareWorkflow061](WORKFLOW061.md).
Opening a bundle does not execute its files or issue browser commands.

## Screenshot-bound pointer input

`browser.captureParityVisual` can return a `visualInput` receipt for a supported
viewport PNG or viewport clip. Pass it unchanged with `browser.pointerGesture`
and specify the points in PNG pixels. DevAiAye maps them to CSS coordinates and
checks the same tab, document, scroll, viewport, zoom and device scale before
dispatch. If the receipt is absent or the capture changed, capture again or
choose a semantic locator. Full-page, browser-window, rotated and pinch-zoom
captures do not provide this mapping. Geometry matching is not evidence that a
control or its underlying application state stayed the same. When available,
use an explicit hit selector and a postcondition appropriate to the operation.

## Verify a drag without losing an item

For a sortable list, verify the entire order. Finding B in the first
column alone cannot tell you whether A survived. Add this option to a
`browser.pointerGesture` drag after inspecting the current page and
choosing the points. With `planOnly: true` the tool estimates the extra
reads without sending input or observing the page.

```json
{
  "orderCheck": {
    "selector": "#columns header",
    "before": ["A", "B"],
    "after": ["B", "A"]
  }
}
```

Use one main-document CSS selector for the item labels. The arrays must
contain a changed permutation of 2–32 distinct, nonblank rendered labels,
each at most 160 Unicode code points with no surrounding whitespace.
Checks use `rendered-equals` and require the exact count in DOM order,
which may differ from CSS layout. The tool samples the same document before
moving, before pressing and after release. It checks an optional `hitSelector`
again before pressing. With a separate `postcondition`, both observations
must succeed. They are separate samples. Without `orderCheck` a drag reports
`orderVerification: "not-checked"`.

On `POINTER_ORDER_PRECONDITION_FAILED` or `POINTER_HIT_CHANGED` the pointer
may have moved, but no button press was sent. After a completed input,
`ACTION_POSTCONDITION_NOT_OBSERVED` means the expected state was false or
could not be established. Inspect `pointerProgress.orderCheck` and reread
the actual items before deciding what to do. Do not retry automatically.
Use stable item IDs or an application read for duplicate labels, virtual
lists, shadow trees, or changes that must persist after a reload.

For sensitive screenshots, the default `maskPolicy:"report"` can save a PNG
with warnings. Use `maskPolicy:"require-covered"` with `maskCounts` to
withhold the image if counts, stable geometry or final opaque pixels cannot
be verified for the requested masks. Review `maskCheck` and the entire
image before sharing. See [mask coverage](PARITY045_WORKFLOWS.md#check-a-screenshot-before-sharing-it).

## Scoped screenshot timing and recovery

`browser.captureParityVisual` accepts `captureTimeoutMs` from 1 to 50,000
milliseconds, default 15,000. Leave extra time in the caller's deadline for
transport, confirmation of the source and local publication. An earlier client
timeout can leave the operation in flight. Inspect `browser.sessionStatus`
through the same MCP connection and session. It reads the current operation
and latest direct capture receipt, including the method, without issuing a
browser command. One status request can enter while all four regular MCP
slots are occupied. The receipt is process local and expires with the session.

If Chrome stalls in a background tab, inspect the visibility receipt. With
authorization to change the active tab, use `focusTarget:true` to bring the
claimed page forward before measuring it. The original source is checked again.
`visualInputStatus` reports why a capture has no usable pointer mapping.

Both `captureParityVisual` and `captureVisual` check the destination before
capture and validate PNG chunk structure and checksums through IEND before
publishing from a staging file. Choose a writable directory on a filesystem
that supports hard links.
An existing destination is preserved. A destination that becomes unavailable
after acquisition is reported at publication. Acknowledged cancellation before
publication leaves the final path unused. A timeout during element capture can
still affect browser scroll or animation. Check the reported phase, match
count and input field before repeating the request. If the connection is lost,
reconcile the original claim and any published file before retrying.
