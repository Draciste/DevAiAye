# Lifecycle, journal and recovery contracts (merged 083)

This candidate repairs the 0.4.41 independent lifecycle findings L1–L3 and the
AnArcheolog input/inventory findings F2/F3. It also adopts bounded journal reads,
historical job-close receipts, precise origin-access errors and sampled capability
wording. The release selector and the immutable 0.4.41 tree are outside this change.

## Effect admission and reconciliation

`effect` captures the original lease object, session, connection document, claim
generation and ownership before its first await. It rechecks after preparation
and forwards the same admission function through `run`/`call` to the existing
last pre-spawn check in `nativeCommand`, including file-backed code transport.
Replacement claims are never adopted midway through an effect.

Known failures before effect dispatch report `dispatch:'not-attempted'` and
`effectUnknown:false`. An owned prepared/dispatched journal is moved to `failed`
when its revision and identity still match; it is never deleted to make an ID
reusable. A journal lock, foreign ID, unreadable record or conflicting revision
remains evidence. Failure to record the nondispatch transition is reported
separately as `journalError`. Actual dispatch with a missing/unusable outcome
remains `unknown`, with no automatic replay. Confirmed journal commits remain
confirmed if subsequent completion/cleanup fails.

After the action provider returns explicit verification, a journal error carries
`operationVerification` with the operation ID, returned verification,
observed revision and journal persistence. The receipt qualifies the caller's
verification contract, including routine results whose application check was
not requested. A previously dispatched operation with an unconfirmed final
write still requires reconciliation under its original ID.

`reconcileOperation` retains the original claim across its awaits. The executed
browser body checks the journal document and admission URL immediately before
the caller check and again after its result. A final host identity check precedes
the journal transition. Drift leaves the old record unresolved; a predicate on a
replacement document cannot confirm the old document's operation. Existing
journals identify their original document but do not contain its historical URL;
the URL guard uses the initial reconciliation observation of that document.

These checks are admission and observation boundaries, not an atomic cancellation
of already-dispatched code, browser rollback, or proof of server effects. Trusted
caller functions and their explicit postconditions remain the caller's contract.

## Browser jobs and historical close evidence

`closeOwned` and `verifyOwnedTabClosure070` report `closureEvidence` with the
original creation and separate readings for the provider Page, native tab,
and tab group. A scoped Page closure leaves the native tab and group
unverified. Detach counts newly observed provider-page and native-tab closure
separately. When native verification is needed, use an authorized source with
the exact native identity. Several tabs can share a URL.

Read `closureDecision`. A closed provider Page can leave the tab open.
`nativeClosed` is true, false or null (unknown). A helper can still need
review when the original tab is gone. If `requiresReview` is true,
[recheck the original identities](CONNECTION077.md#when-a-page-disappears-before-cleanup)
before any further close. Do not replay a close based on the URL.

A scoped close can return `closed:false` with `closePhase:awaiting-observation`
or `awaiting-dialog`. The latter carries a witnessed `beforeunload` event and,
when still open, an exact `dialog.ref`. Use the original session and owned tab.

- To cancel leaving while retaining the document, call `closeOwned` with
  `closeDialog: {"ref":"<dialog.ref>","decision":"keep"}`. In CLI use
  `close TABID --session SESSION --dialog-ref REF --dialog-decision keep`.
  Read the same tab to confirm its state. `kept-open` permits a new explicit
  close after saving or finishing the work.
- If an already authorized external controller closes the dialog, check the
  original creation again. `present-after-external-dialog` means the same Page
  responded and its main frame did not navigate during the close attempt.
  Playwright's event does not supply the external decision. The observation
  re-arms a later explicit close without sending one.
- When Playwright CLI's current Page blocks the provider command, use a known
  separate control tab in the same CLI session. Take its current CLI index
  from `tab-list` and specify `controlTabIndex` for MCP `closeOwned`, or
  `--control-tab-index INDEX` for CLI `close`. This may change focus. Check
  both tab identities first. The exact owned `tabId` remains the close target.
  If there is no verified control tab, use a separately authorized diagnostic
  route or let the user act on the witnessed dialog.
- To confirm leaving, use `decision:"discard"` only for work that may be
  discarded under the task's authorization. Verify closure of the original
  creation afterward. A decision receipt can arrive before Page closure.
- A timeout, an unavailable provider, and an observed dialog are different
  outcomes. `commandObservation.modal` can describe a Playwright CLI refusal
  on its current Page. Check its mapping to the requested tab. An already
  authorized connection can use Playwright `dialog-dismiss`/`dialog-accept`
  or DevTools `handle_dialog`, with independently identified targets. Playwright
  CLI uses its current tab and DevTools uses its own `pageId`. For a mounted
  HTML dialog, use the page's ordinary controls and verify their effect.

When a provider Page disappeared before close dispatch, its receipt records
`providerCloseDispatch: "not-dispatched-page-already-closed"`. The scoped
Playwright IDs alone do not authorize a native close. `nativeCleanup.creations`
preserves bounded follow-up references, while the top-level `complete`
describes transport and provider cleanup. Reissuing detach on a disconnected
session returns its historical receipt without sending a new close. Use an
authorized native inventory for exact tab absence and saved group state.

When unresolved tabs block detach, `phases` separates already observed tab
closures from the provider detach. Each available `closeEvidence` preserves
the last close phase and the next safe recovery action. The MCP session remains
available for recovery and a subsequent detach.
Check `verifyOwnedTabClosure070` with the original creation ID before proceeding.
An unresolved operation may still finish. Computer Use can independently inspect
the exact browser dialog and its tab when provider evidence is unavailable. To preserve a
task-owned tab, use CLI `release`, the library's `release(tabId)`, or MCP browser
action `release` with `preserveOwned:true`. Then detach the original session. A
new DevTools `--autoConnect` permission request is Chrome UI outside the page
protocol and requires browser consent. Reuse an existing authorized route or
use a disposable profile for diagnostic work that can run in isolation. Keep
the connection phase and evidence about the page dialog separate.
MCP `sessionStatus` reports the operation ID, local attachment phase and
most recent operation receipt outside the ordinary per-session gate.
`consentPrompt:unverified` calls for independent evidence of a native prompt.

`startBrowserJob` validates summary, function syntax, supported options, limits,
effect acknowledgement and any postcondition before reserving the job ID. Its
default summary and existing numerical defaults remain supported. Deterministic
input rejection creates neither a job handle file nor an operation record.
Later preparation failures carry precise nondispatch metadata, without deleting
foreign or uncertain evidence. Pure `lifecycle083Schemas` and matching validators
in `tools/lifecycle083-schema.mjs` support CLI/MCP discoverability and direct use.

A successful terminal close (`closed:true`) saves a bounded historical receipt
in `jobs/closed/<id>.json`, tied to the full original handle, including connection,
document and claim generation. Later close, owned cleanup and recovery can reuse
that receipt with `historical:true` and `browserChecked:false`, including after
the lease is gone. This is historical local evidence, not a fresh browser check.
Receipts omit job progress/results and retain the original no-replay handle file.
A cooperative stop request (`closed:false`) is not a terminal receipt. Corrupt or
mismatched saved close evidence prevents another close call and remains available
for inspection. An unsuccessful receipt write after browser close is explicit;
it never silently requests another close.

## Portable provider startup

The normal provider close state machine now exists before `newContext`. If context
creation and cleanup both fail, the error preserves the original `cause`, the
`cleanupCause`, `closureState:'unknown'`, `effectUnknown:true` and a scoped `close()`
retry function for the single browser created by that launch. Concurrent retries
join the same close promise. There is no profile-wide kill or new context retry.
If cleanup completes, context failure instead reports `closureState:'closed'`.

## Local inventories and diagnostic precision

- Session inspection reports `claimsAvailable`, `claimsValid`, `claimsReturned`,
  `claimsInvalid`, `claimsTruncated` and `claimsInventory`, separately from
  `operationsTruncated`. Invalid/omitted claims make the inventory partial.
  Unreadable claim totals are `null`; absence is reported separately.
- Journal reads are capped at 16 KiB, 100 nodes and depth 4 before schema checks.
  Record version, filename ID, identity, state, revision, summary and timestamp
  must be valid before recovery/update uses them. Corrupt records are preserved.
- Origin checks use `lstatSync`; existing evidence includes a broken symlink.
  Only `ENOENT` means absence. Access/I/O/non-directory failures report
  `SESSION_ORIGIN_UNAVAILABLE` and the original `originCode`, blocking a silent
  session fork. This adds no migration or unlocking behavior.
- Capability output describes a permission sample, with checked time, cache
  expiry and explicit refresh route. Actual browser permissions still apply
  independently to every invocation.

## Verification and limits

Windows/Node synthetic verification on 2026-11-17: the new lifecycle matrix passes
40/40 in this candidate; the same matrix against immutable 0.4.41 produces 5
passing positive controls and 35 expected failed contract checks. These checks
cover both repaired defects and adopted diagnostic/recovery features; the failure
count is not a count of distinct security defects.

The selected candidate matrix plus operation-journal, UTF-8 and transport-deadline
regressions passes **51/51**. After the main task reconciled the three old
merged082 nondispatch expectations, the selection including merged082 passes
**68/68**. Logs are in the workspace audit directory
`plugin-auditor/audits/devaiaye-merged-083-20261117/lifecycle/`:

- `baseline-final-083-tests.txt`: 40 tests, 5 pass / 35 expected failures, exit 1.
- `candidate-final-targeted-tests.txt`: 51 tests, 51 pass / 0 failures, exit 0.
- `candidate-final-selected-tests.txt`: 68 tests including merged082, 68 pass /
  0 failures, exit 0, after the missing-claims guard diagnostic adjustment.
- `candidate-selected-tests.txt`: earlier 61-test run, 58 pass / 3 failures from
  old merged082 assertions expecting `unknown` for proven nondispatch guards.
  The candidate now correctly records `failed` and explicit nondispatch; those
  candidate-only old expectations were subsequently reconciled by the main task;
  the final selected log confirms the resulting contract.

The baseline override for the matrix is `DEVAIAYE_LIFECYCLE083_RELEASE`.
Test temporary state was scoped to the audit directory for captured runs. No
Chrome, other browser, VM, actual external effect, or whole test suite was run by
this lifecycle task. Transport checks use trusted local Node stubs only. Portable
APIs are designed for Windows/Linux/macOS; Linux/macOS and live browser/provider
behavior are not verified by these synthetic Windows results. Integration and
live verification belong to the main task.

For browser jobs use `closeOwnBrowserJobs` with bounded pagination or
`closeAllOwnBrowserJobs` for the owned set. Inspect remaining jobs and failed
cleanup before releasing the session. A returned list alone does not establish
that every remote operation has stopped.
