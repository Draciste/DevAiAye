# Batch workflows: operational guide

A step can set `requiresEvidence` for individual IDs in its `dependsOn`
list. Use `state` when the observed state is enough and `transition` when a
change must have been observed. A `state-observed` action can satisfy ordinary
dependencies and a state requirement. Its result does not establish which
operation produced the state or whether the service committed it. A legacy
record without explicit transition evidence cannot satisfy that requirement.

Form steps with unfinished fields or a later guard failure retain bounded
per-field receipts and omit entered text. The compact result summarizes inline
receipts or points to their artifact. A completed routine command reports
`dispatch: 'completed'` with `applicationVerification: 'not-checked'`.
The workflow's separate step condition and source checks still control dependents.
A late step result can be retained with an uncertain execution status.
The runner checks durable pause and cancel requests after admission and preconditions for every read, wait and action. A command already in flight retains its original ownership until it settles.
When a command supplies completion evidence after cancellation or a deadline,
the step reports that evidence separately from its uncertain outcome. The
interruption still prevents subsequent effects and dependent work.

If a foreground check detects lost focus before a step dispatches, the step
reports `pauseScope: 'actions'`. Later actions that would otherwise run pause
for this execution. Independent reads can continue through their own admission.
A browser command with an uncertain outcome still requires reconciliation.

A step using a focus lease reports `focusCleanup` separately from its dispatch
and application evidence. A verified release records both watcher results. A
partial release retains the per-watcher outcomes in tab-activation and
window-focus order. If the release fails before those outcomes are available,
`unverified` preserves the bounded error code and both exact watcher handles
when available. Verify the original connection before using a returned handle
with `closeWatch`.

After a form step, compare `fieldSummary` with `finalRead` and
`stepDiagnostic`. Earlier per-field matches can coexist with a later
mismatch. A partial write or uncertain final check requires reconciliation.
Explicit resume can retry a paused preflight with a fresh attempt ID when
no field command was dispatched. It cannot safely replay uncertain writes.

Explicit resume retains unresolved watcher cleanup tied to the previous
`attempt` and `operationId` in `attemptHistory`. The latest step's cleanup
describes only that step's latest attempt. Compact output includes the historical
cleanup receipts and full status includes the checkpoint history. A retained or
unavailable MCP result includes bounded cleanup receipts with omission indicators
when they exceed its metadata allowance.

This guide describes the registered local workflow interface. Registration and preflight do not establish browser connectivity, target permissions, or successful execution. The caller-facing `runId` names the saved workflow; `executionId` identifies its underlying journal run. Workflows use an already attached, explicitly claimed tab; they do not attach or take foreground implicitly. The separate `batch` CLI command is the existing lightweight read batch, not the durable workflow described here.

## A minimal workflow

Save this as `workflow.json`, replacing the run ID as needed. It uses a bounded reader with a dependent readiness wait; it makes no site changes. Method-specific options remain subject to the underlying method's validation.

```json
{
  "method": "runWorkflow",
  "options": {
    "runId": "example-read-01",
    "plan": {
      "preset": "durable",
      "timeoutMs": 30000,
      "idleTimeoutMs": 10000,
      "steps": [
        { "id": "page", "kind": "read", "method": "reader", "args": { "scope": "body", "maxChars": 4000 } },
        { "id": "ready", "kind": "wait", "method": "waitForState", "args": { "selector": "body", "timeoutMs": 3000 }, "dependsOn": ["page"] }
      ]
    },
    "full": true
  }
}
```

For a claimed tab in an existing session, invoke `node bin/devaiaye.mjs dev TAB_ID --session SESSION --request-file workflow.json`. Use `batchPreflight` in the same wrapper before running when a compile/scope preview is useful. Preflight returns the bound `source` and complete `plan`; keep that exact plan for resume. Document binding is the default; `sourcePolicy:"same-origin"` permits same-origin document changes and offers weaker continuity; opaque origins such as file/data cannot use this relaxation. Focus, auth, and partial-acceptance options also contribute to the bound source. Changing them or the plan prevents resuming the old checkpoint.

In the library, call `client.batchPreflight(tabId, options)` and `client.runWorkflow(tabId, options)` on an attached `BrowserAccess` with a claimed target. In MCP, use `devaiaye_browser` with `action:"dev"`, the session, tabId and the same `{method,options}` request. Attach and claim explicitly in that MCP session first. Schemas are discoverable using CLI `schema runWorkflow` or MCP `devaiaye_schema` with `method:"runWorkflow"`.

A standalone `waitForState` checks the source of the matched observation before
releasing dependent steps. If an earlier checkpoint cannot prove that source,
reconcile its previous effects before starting a fresh run. The explicit
`same-origin` policy still applies. Use `readFrame050` as a read step with a
current `frameSummary` target from the same claimed tab. The selected frame's
document and the enclosing workflow source must both validate.

## Plan and controls

The presets are `read`, `guarded`, and `durable`. `read` disallows actions; `guarded` allows typed actions; the browser adapter makes `durable` persistent automatically. Set `persist:true` to persist either other preset. A run has 1–200 named steps of kind `read`, `action` or `wait`; `dependsOn` may refer only to earlier steps. `batchMethods` lists registered names and classifications. The adapter rejects an unsupported method, caller-supplied action operation ID, and implicit `focusTarget` request. Conditions are `waitForState` option objects, not scripts. The preflight result does not validate every method-specific argument or establish site authorization.

Read evidence is checked against the actual acquired identity and continuity of
the source. Requested readiness captures and requested heap readings contribute
to completeness. `acceptPartialSteps` can accept a declared data gap after
the readiness, source and ownership prerequisites hold. An unsatisfied readiness
goal, a pending transition, an error or unresolved interaction evidence blocks
dependent steps. Both workflow output modes report bounded `stepDiagnostic`
state and reason when available. For readiness the diagnostic also reports
whether the workflow accepted a data gap.

An accepted read can complete for dependency scheduling while
`resultCompleteness.state` is `partial-accepted`. Its
`unresolvedRequirements` lists the `requireResolved` fields that remain
unresolved. Compact and full status preserve this distinction.

If resuming an older checkpoint produces `BATCH_READINESS_INVALIDATION_REQUIRED`,
use `batchInvalidate` for the named step to explicitly renew the affected
evidence before resuming. Resume applies the readiness decision to the saved
observation whether it is inline or in an artifact. Artifact bytes must pass
integrity and bounded JSON checks before use. Unmet, missing or unrecognized
readiness and expired process-local originals require invalidation.

With `sourcePolicy:"same-origin"`, an explicit dependency on `pageReadiness` or
`observeContent` requires a coherent sample of the current URL and document at
step admission. This applies to fresh samples and resumed inline or artifact
results. After a route change or reload, the completed sample remains available
in the checkpoint as historical evidence. The dependent step reports
`BATCH_READINESS_INVALIDATION_REQUIRED`. Use `batchInvalidate` on the named
readiness step and resume to acquire a new sample.

Compact output includes one status per step, uncertainty, operation IDs, artifact references and changes from the previous persisted state. Set `full:true` to request the full checkpoint state; large full MCP responses remain subject to the transport output bound. The checkpoint path returned by a persistent run identifies its directory. Persistent inline JSON results are limited to 16 KiB; larger results up to 4 MiB are saved as artifacts with byte count and SHA-256. Nonpersistent runs include those results inline in the returned full state. `maxArtifactBytes` bounds cumulative large-result bytes retained in either mode, default 16 MiB and maximum 128 MiB. Results exceeding either limit or not serializable are marked unavailable; read steps become partial and dependent steps do not run. A confirmed action retains its effect status even if its result is unavailable, but its dependents are blocked and the overall run is partial; it is never automatically replayed. Small inline results are not charged to this large-result budget; the 200-step and 16 KiB inline bounds limit their combined data to roughly 3.125 MiB plus state overhead. Compact output identifies omitted results. For a queued group of controls, priority is cancel, then pause, then resume, regardless of filename or timestamp ordering; the checkpoint records the processed action in `lastControl`. A control request acknowledges queuing, not processing. A stopped run retains the full status vector. Result files and checkpoints may contain page data; protect their directory appropriately.

Use CLI `parity METHOD --request-file REQUEST.json` or MCP `devaiaye_artifact` `{ "method": "METHOD", "request": {...} }` for these local operations:

For a persistent readiness read, an acquired original behind compact output is
materialized before checkpointing and follows the same inline/artifact budgets.
The checkpoint contains the original acquisition even after the client exits.
If it cannot be materialized, the step reports unavailable evidence and blocks
dependent steps. A live continuation still belongs to its originating client.
Saving the original can increase disk use and retain sensitive page content.

- `batchStatus` with `{directory, full?:true}` reads the checkpoint; `batchControl` with `{directory, action:"pause"|"cancel"|"resume"}` requests a control at the next boundary. A resume request does not launch a process: run `runWorkflow` again with the same run ID, exact preflight plan and `resume:true`.
- `batchReconcile` with `{directory, stepId, outcome:"confirmed"|"not-applied", evidence}` records an independently established conclusion. `not-applied` makes a later explicit retry possible; use it only when evidence establishes that no effect occurred. The old attempt's diagnostics and cleanup are available in `attemptHistory` via full `batchStatus`. Neither the operation ID nor the journal guarantees server-side exactly-once behavior.
- `batchInvalidate` with `{directory, stepIds, reason}` invalidates declared dependent evidence. Completed reads and waits become eligible on resume with a fresh operation ID. Compact status includes the latest invalidation reason and time. Full status retains up to eight ordinary invalidated read or wait attempts in `attemptHistory`, with their operation IDs, timestamps and diagnostics. The old result body is dropped and `attemptHistoryDropped` counts older ordinary entries omitted. Attempts with unresolved watcher cleanup stay in history subject to the checkpoint write budget. Confirmed actions require reconciliation with renewed evidence before their dependents can proceed.
- `batchCompile` validates a complete plan with `source`; `batchEstimate` reports supplied call counts and, only if supplied, measured token information. A transport-time estimate is arithmetic from the supplied latency, not a benchmark.

An unresolved dispatched action becomes `uncertain`: dependent steps and later actions are blocked, while independent reads can continue after the in-flight call settles. A partial read blocks its dependents and is retried only on explicit resume. `acceptPartialSteps` is an explicit per-read policy, bound to source identity; it changes the run's acceptance conditions. Paused foreground steps can coexist with independent background reads. `focusSteps` requests foreground checks, not a focus steal; an optional `auth` guard and source checks are evaluated at action boundaries. None makes remote effects atomic.

Acceptance requires at least one usable item from a multi-item read. Under
same-origin continuity, traversal through intermediate dependencies preserves
the readiness binding through waits, reads and actions. To qualify a fresh
sample after a deliberate same-origin transition, use a readiness step with
explicit `allowNavigation: true` and depend on that step for later actions.
An unavailable artifact blocks steps that need it. Independent work
can proceed when it fits the remaining or inline budget.

### Check the result before continuing

Persistent runs bind each inline result or file to the plan, run, step, method,
operation and attempt. The completion record also binds the decision that
allowed a dependent step. A missing, unreadable, mismatched or older unbound
result can leave the original step marked `completed` with delivery
`unavailable`. Inspect `BATCH_RESULT_UNVERIFIED` or `BATCH_ARTIFACT_UNVERIFIED`.
The affected chain waits. Unrelated work can still run.

Each registered browser step has its own minimum result requirements. For
example, a page read needs page text, coverage and a document identity. An
empty string from that read can be valid. A different method's response
with a `text` field cannot substitute for it. Even `acceptPartialSteps` cannot
waive a missing result or an incompatible response. When a partial result
is explicitly accepted, the recorded limitation travels with the step and
prevents an unqualified replay comparison.

If a growing checkpoint moves a result to a separate file, the writer
checks the inline evidence before binding the new location. A missing or
inconsistent command receipt leaves an action uncertain. Reconcile it
against independent evidence for that attempt before resuming. A passing
postcondition alone cannot replace the receipt or justify another click.

The browser runner checks the returned operation ID before accepting a new
action result and checks it again when reading stored evidence. A valid
receipt from another attempt cannot authorize a dependent step. For a form,
each requested stage and field must match the recorded order, field operation
ID and requested value verification. While a command remains uncertain,
inspect its original journal and the application before choosing a recovery.

Keep the original checkpoint, plan and files together. Restore the exact
result or use `batchInvalidate` on the affected read and resume explicitly.
A partial, cancelled or skipped dependent read can run again. A verified
offer is sampled again before it admits that read. A changed offer needs
invalidation and review. Incomplete evidence at the time of rechecking
produces `current-unverified`. Check the listed blockers before resuming.
When a field read hit a limit, `stepDiagnostic.sourceLimits` or the resume
error's `offerRecheck.sourceLimits` can distinguish `time` from `nodes` or
`text`. These categories describe the observation. They do not prove that
the product, amount or stock changed.
See [offer diagnostics](FIELD100.md). Never repeat an action to reconstruct
a missing file.
See [validated plans and replay](WORKFLOW061.md) for recording account and
object evidence before the first run. These local integrity checks assume a
trusted workspace. They do not authenticate an edited journal.

The compact result preserves `dispatch: 'completed'` and the verification
from the action method when observed. An action with its own verified predicate
can still leave a distinct step condition `stepPostcondition: 'not-observed'`
or `'not-checked'`. A source change after the action keeps the bounded command
receipt and blocks dependents. Reconcile before issuing another action.
When the provider reports a timeout or pointer interception during `actOn`,
the uncertain step includes `actionFailure` and a read-only check on the
original tab. The classification describes the provider report. The action
remains unresolved until reconciled.

A readiness step can include `stepDiagnostic.observationTiming`. Set
`requireWithinCallBudget: true` in that step's readiness arguments to require a
sample before its call deadline. A late or unqualified sample blocks dependencies
under this option even with `acceptPartialSteps`.

A compact bundle failure exposes the same bounded `readFailure` in compact
and full step status. Use its phase, cause category and same-tab recovery
guidance before selecting a fresh read. A failed read blocks its dependents.
If a failed read has a matching saved original navigation, the bounded
`readFailure.navigationAttempt` identifies that attempt and its reported
command outcome and code, when available. Use `navigationStatus072` to check
the current tab separately.
`limitFailure` identifies a known phase, field, unit, bound and observed size or
amount at the boundary check. A timed read exposes `readFailure` or `limitFailure`
on its own read record. An enclosing workflow retains the first such timed
diagnostic as `timedFailure`, indexed by the inner step, even if it cannot store
the entire result. A source change can withhold the body while retaining this
diagnosis and a `bodyWithheld` marker. A new read requires checking the original
claim and the intended document before continuing.

When the control inventory stops traversal, a read step may include
`readRecovery` with `collectControls: false`, the tab and document, and the
frame target for a child read. Verify that binding and apply the patch to the
original read options. Compact status preserves the hint when the full result
is stored separately as an artifact.

The full form failure receipt carries a field's recognized failure reason and
recorded handle cleanup counts when available.

## Deadlines, progress, adaptation and recovery

`timeoutMs` and `idleTimeoutMs` constrain the run and steps; queue time is independently bounded by `queueTimeoutMs`. Timers use monotonic elapsed time in one process. Timeouts and cancellation request cooperative abort; an in-flight provider call can outlive the limit, and the runner keeps ownership until it settles. `waitRetryAfter` accepts a supplied Retry-After value and `maxDelayMs`; `waitDownloadProgress` and `waitJobProgress` accept a same-tab existing `handle`, optional `timeoutMs`, `pollMs`, and `progressFields`. If Retry-After exceeds the permitted waiting budget, the wait fails and blocks dependent work instead of permitting an early retry. Download operations use only post-baseline candidate items; completion does not prove causal attribution to an operation. Increases in download bytes or selected job progress, including stage changes, refresh idle progress; a heartbeat alone is not progress. An observed completion is not proof of a durable application commit or verified local file.

The route breaker is scoped to connection and method; capability/latency entries additionally bind environment, source and operation inputs. Durable runs share adaptation within the local coordinator; nonpersistent runs keep it only for that run. Cache TTL is five minutes; explicit environmentRevision can invalidate changed external configuration; `adaptiveTiming:true` opts into bounded timing suggestions based on observations. `resetAdaptive:true` resets adaptation state for the run. `minIntervalMs` spaces workflow dispatches, not every internal browser/network request; optional `resources` checks local host memory/headroom without killing processes. Unavailable resource telemetry pauses admission. Clock/suspend discontinuities detectable at step boundaries pause affected steps; wall/monotonic disagreement over five seconds or a gap over five minutes is conservative evidence, not identification of its cause. These are local cooperative controls: other browser tools and humans do not participate in the batch profile lock, and local host memory is not a remote guest measurement.

A positive queue budget lets a waiting controller retry exclusive creation of the profile lock. On Windows this includes brief access denials during handover. Persistent access errors stay errors. With a zero budget the first conflict returns immediately. The retry never repeats work or deletes a competing lock. Release checks the file identity and the ownership record. If either changed, inspect the lock before proceeding.

Locks are never stolen automatically. `batchLockStatus` accepts `{directory,kind:"run"|"profile"}` and returns the lock hash and owner PID when available. Run locks live in the returned checkpoint directory; the profile coordinator lock lives in the local user-state `batch-coordination` directory. With all controllers quiescent, `batchLockRecover` takes the same directory/kind and `expectedHash` from inspection. It removes only a matching unchanged lock whose owner PID is demonstrably dead; live or unknown PID, changed lock or hash blocks removal. A residual check-to-unlink race remains, so ensure no controller starts during recovery. Lock recovery is housekeeping and does not reconcile browser effects.

For the adapter contract see [the batch runner](../tools/batch-runner047.mjs).
Use the reviewed method allowlist and supply a condition checker when the
plan includes a precondition or postcondition. Use one writer per run.
See [result validation](#check-the-result-before-continuing). Capability registration, local tests, live-browser observations and server truth are separate evidence classes.

Job and download waits check their own deadline again after the provider returns. A late sample stays available in the failed step receipt. It cannot release dependent steps. Step and workflow idle budgets span admission, preconditions, execution and postconditions. Progress after an expired deadline cannot revive the step.

`waitForState` reports a provider sample received at or after its observation
deadline as `timeout` with a stage, elapsed time and timeout in
`observationTiming`. `lateObservation` reports the marker sample and whether its
bracketing URL and document agreed when the final identity arrived late. Batch
preconditions and postconditions retain bounded timing, markers and source-check
status under `conditionObservations` in full step status. Compact step status
includes `stepDiagnostic.reason: "observation-after-deadline"`. `actOn` retains
its completed dispatch when a postcondition check returns late and reports
`postconditionCheck.reason: "observation-after-deadline"`. Dependent work
requires an observation accepted within its deadline.

For `readBatch`, inspect each requested item and its status before using the
aggregate. `reconcileOperation` checks the identified operation against the
selected tab using a trusted check. Preserve the journal and distinguish
reconciliation of one operation from invalidation of workflow dependencies.
