# Current content observation

Use `{"selector":"#status","text":"Saved","textMode":"equals"}` in a
`pageReadiness` goal, `waitForState` or an `actOn` postcondition. It compares
the full observed text, preserving characters and separating block runs.
An incomplete scan cannot confirm equality. `exact` preserves whitespace
for a substring. `rendered` collapses ordinary whitespace and accounts for
simple CSS case transformations. Readiness defaults to rendered matching.
`actOn` defaults to whole text and treats `exact` as `equals`. For a substring
use `rendered` explicitly. Independent waits retain their substring default.

These checks traverse the accessible open shadow and slot tree. Narrow
the selector when the scan is incomplete. Opacity, visibility and common
zero-area clips are checked, but visual occlusion and successful persistence
are separate questions. For a state transition require an unsatisfied baseline
and recheck the same record. A late observation does not justify replay.
Check a combobox's expanded state and selected value separately from filling.
A native read-only field can have a value and remain enabled. `editable`
describes a potential input target. `contentEditable` is the DOM property.

When CDP frame discovery is unavailable, try `frameSummary` with
`includeReadTargets:true` and `readFrame050` on an identified frame.
`armDialog` requires watch and CDP support. An unarmed watch does not prove
a dialog is absent. Browser permissions are separate from beforeunload.
A provider Page closure does not establish native tab or group removal.

Optional `detail:'compact'` retains the same acquired full original via `readObservation082`. Sensor observation intervals/phase costs and nonnegative effective budgets distinguish transport costs from idle expiry; source rechecks remain intact.


`pageReadiness(tabId, options)` takes one bounded current assessment. It does not
wait, navigate, change focus or claim that an unknown task is satisfied.
`observeContent(tabId, options)` can sample immediately or passively observe the
same claimed tab within a fixed host monotonic budget. `continueContent(handle,
options)` takes a new live observation; reading a retained observation082 original
remains a different operation. `closeContentObservation(handle)` closes this
coordinator's own optional watcher and local handle. It does not close the tab.

The readiness084 contract describes content evidence. Existing `readiness073`
continues to diagnose connection, claim and capability health.

On a scoped Playwright connection the coordinator samples the claimed Page.
`coverage` identifies the Page observation and unavailable native sensors.
Use `open` then `pageReadiness` or `observeContent` on that same tab for an
explicit DOM goal. Continuous native navigation monitoring still requires a
provider with native tab events.

## Example

```js
const current = await browser.observeContent(tabId, {
  policy: 'adaptive',
  goal: {selector: '#results', text: 'Requested record'},
  markers: {loading: '#loading', challenge: '#human-check'},
  callBudgetMs: 30000,
  totalBudgetMs: 60000,
  verificationGraceMs: 6000,
  capture: true
});
let active = current.continuation?.handle;
try {
  if (active) {
    const newer = await browser.continueContent(active, {
      callBudgetMs: 30000,
      capture: true
    });
    active = newer.continuation?.handle;
  }
} finally {
  if (active) {
    try {
      const cleanup = await browser.closeContentObservation(active);
      console.log({cleanup});
    } catch (error) {
      console.log({cleanup: 'unverified', code: error.code ?? null});
    }
  }
}
```

The browser adapter exposes these methods through the release's shared registry.
The coordinator's exports are `readiness084Methods`, `readiness084Schemas`,
`readiness084TabNames`, `readiness084HandleNames`, `readiness084GlobalNames`, and
`contentObservation084HandleSchema`. `validateReadinessRequest084` validates
before an integrating entrypoint performs any tab creation. The internal
`armContentObservation084(client, tabId, options)` binds the observation and arms
supported scoped native metadata before an independently authorized navigation;
it runs no DOM probe or navigation. Its handle retains the requested observation
policy. `cleanupReadiness084(client)` returns a result for each of this client's observation handles. While a command is in flight, the busy entries identify both its observation and any other observations waiting for the client. Retry cleanup after the command settles. A watch reset preserves the largest observed native event loss count in `coverage.nativeEvents.dropped` as a lower bound. Later event coverage is unavailable.

## Options and result meaning

The exact JSON schemas live in `tools/browser-readiness084.mjs`. Defaults are
initial tuning values rather than measured universal service timings.

| Option | Default and contract |
| --- | --- |
| `policy` | `adaptive`; `snapshot` returns a crossed-document sample as pending immediately. A fresh sample requires another call. `until-goal` waits for the same explicit conditions within the budget. A missing goal remains unknown. |
| `goal` | Optional selected main-document `{selector,text?,textMode?,attribute?:{name,value},value?}`. The default `rendered` text match collapses ordinary whitespace outside preformatted text. Use `exact` for raw characters in the visible text nodes. The goal checks layout and opacity. |
| `markers` | Optional CSS selectors `ready`, `empty`, `error`, `login`, `challenge`, `loading`; simultaneous active markers remain conflicts, with the original evidence preserved. |
| `expectedURL` | Optional exact current URL condition, combined with the selected goal and ready marker. It does not authorize a navigation. |
| `callBudgetMs` | 30000, range 1–300000. Each next command is admitted against the remaining call and total deadlines. |
| `requireWithinCallBudget` | `false`. With `true`, readiness must be established by a coherent sample received before the call deadline. A late match remains visible but cannot release a dependent workflow step. |
| `totalBudgetMs` | 60000, range 1–300000. The absolute deadline starts at binding and includes time between continuations. Events and spinner changes do not renew it. |
| `verificationGraceMs` | 6000, range 0–30000. Applied once per unresolved episode in a waiting policy, subject to the call and total budgets. |
| `pollMs` | 500, range 10–5000. A host wait between bounded samples; no page timers are patched or enumerated. |
| `capture` | `false`; `true` uses the existing bounded `readPage` route (16000 chars, 10000 nodes, 100 items, no form values). |
| `allowNavigation` | `true`; reobserve document and URL epochs on the same exact owned/borrowed claim. `false` ends on a changed source. A transition's initiator is unknown unless separately observed. |
| `watch` | `true`; optional tab-scoped `tabs.onUpdated` metadata with capacity 32, 16 KiB and a TTL ending at the total deadline. Unsupported capability is disclosed and falls back to current samples. |
| `maxNodes`, `budgetMs` | 3000 nodes and 50 page-monotonic milliseconds for the synchronous DOM probe; range 1–20000 and 1–500. Incomplete coverage cannot establish goal success. |

Pass `policy:'snapshot'` and `watch:false` to `pageReadiness` or omit them.
An uncorroborated verification status sentence is reported separately from a
confirmed local marker. If the requested content is missing, a second passive
sample of the same claim can establish whether it has since appeared.
`pageReadiness` accepts `pollMs` for compatibility. Use `observeContent` for
waiting, polling or native events.

The probe checks elapsed time again after inspecting the last element. If
layout or a label read reaches the deadline, `assessment.coverage.truncated`
is true and `assessmentScope.probeLimit` reports `budgetMs`. An earlier match
can remain visible as evidence. It cannot certify readiness or an empty result.

For an incomplete probe, inspect `assessment.coverage.reason`. When the probe
exhausts its time or node allowance, a suggestion can raise that specific limit
within its supported range. Keep the original goal on a new observation. At
the limit, inspect the relevant subtree directly.

`continueContent` inherits `callBudgetMs`, `requireWithinCallBudget`, `pollMs`, `capture`, `detail` and
`retention` from the original observation. Each continuation can override those
options for that call. `detail:'compact'` retains a full original under the
effective retention policy for retrieval via `readObservation082`; retention
failure returns the full result. The original goal, markers, total deadline and
claim are immutable. Snapshot observers retain a continuation when useful.
`pageReadiness` always ends its one-shot observation.
Clean fulfilled goals end immediately. Terminal error evidence, invalid claims,
failed probes and exhausted total deadlines provide no continuation.

Results keep `state`, `stopReason`, `task`, `transition`, `verification`,
`assessment`, `native`, `source`, `budget`, `coverage`, optional `content`, and
`continuation` separate. `usable` means that the explicit current-source predicate
was observed without an opposing marker or known pending transition. Without a
goal, a usable current snapshot remains `usable-provisional` with task `unknown`.
A coherent sample received at or after the call deadline is marked
`task.observationTiming:'received-after-call-deadline'` when the total deadline
has not expired. The default admission policy can still use that sample.
Strict mode reports an in-time sample as `within-call-deadline`; a late match
remains pending and may be read again on the same observation. Neither mode
cancels a command already sent to the provider.
The task reports navigation and content predicates separately. An expected URL can match while the page shows an explicitly empty state or a possible verification control. An ordinary workflow dependency requires usable data. Read the navigation predicate directly for an address-only check. A candidate observed alongside a satisfied content goal remains visible in compact output.
Full and compact results may also show an `interstitial` observation for a
visible country or region selection heading, or a branded client warning.
This is bounded, passive heuristic evidence. A caller-supplied content goal
independently tests whether the intended content is available.
In scoped Playwright, `verification.providerFrameInventory` can report a
recognized provider from the attached Page's frame inventory, even when the
light DOM sampler sees no owner. The inventory reads frame addresses and
projects only recognized provider names. It cannot establish visibility,
interaction, or a block. It never starts a grace episode by itself.
An empty marker is preserved as evidence; it does not establish that the requested
query returned no records. Predicate correlation does not establish action
causality, query freshness or server truth.

For `capture:true`, check `content.completeness` separately from readiness.
The first affordable probe can run independently of a more expensive capture.
On a budget stop check `coverage.samplesThisCall` and `continuation.recovery`
for whether this call sampled, the observed cost, and applicable continuation
options such as reusing the same handle with `capture:false`.
When the current call budget is too short for the probe, `probeOnly` includes
an estimated `callBudgetMs` as well. Apply the returned fields together. If the
estimate exceeds the remaining total budget, `probeOnlyUnavailable` explains
why that option was omitted. An estimate uses completed work and includes
headroom. The continuation still enforces the actual deadlines.
`content.acquiredIdentity` identifies the acquisition, with expected and end
identities when relevant. Full and compact results retain this evidence. A source
change across the current probe is reported as `sourceContinuity:'crossed-probe'`.
An explicitly requested partial or unavailable read remains visible to workflow
prerequisites even when the goal predicate was observed.

A captured body stays provisional when either surrounding check reports pending
or conflicting evidence, or when the final check fails or exceeds an applicable
deadline. A busy declaration before capture can clear afterward while the same
selector matches in both samples. In that case, `readiness-changed-around-read`
qualifies the earlier capture. For an observation with a continuation, request a
fresh capture on `continueContent`, which observes the same tab without replaying
the action. Check `content.provisional` and `content.coherence.goalAfterRead`
alongside `content.completeness`.
`source.identityState: 'last-coherent-sample-or-unavailable'` means the capture
identity is historical evidence in this case. Compact and retained results carry
the same qualification. Composed reads report `requested-capture-provisional`
as a completeness gap.

Verification markers and actual visible control/provider candidates can receive
passive grace even when no addon is known. A clean goal that appears during grace
is rechecked in its actual epoch. Cosmetic rerenders, disappearance/reappearance
and continuations do not restart the episode. Candidate expiry stays provisional;
an explicit challenge marker can become `needs-interaction` with actor unknown.
A control or embedded provider candidate alone cannot block an already fulfilled
goal. Control hints come from bounded labels on visible controls, including
button text and supported ARIA references. They report the label source and
coverage reports labels skipped because of their bounds.
`verification.candidateEvidence` in compact and full output identifies the
strongest observed candidate and its provider or matched phrase language when
available. `und` indicates wording shared by several supported languages. The
detector uses selected phrases across 17 languages. For site-specific wording,
an explicit `markers.challenge` selector works regardless of language.
Automatic candidates include a visible verification heading or status backed
by a matching title or a recognized route, a visible labeled control, and
recognized Cloudflare, reCAPTCHA, hCaptcha or DataDome frame declarations.
Frame declarations identify markup. Loaded child content, viewport
intersection, occlusion and successful verification require separate evidence.
Known background variants and hidden frames appear as
`verification.providerIntegrations` without starting grace on their own.
The [verification evidence guide](VERIFICATION107.md) documents examples,
provider sources and limits.
`verification.episodes` retains up to four observed episodes even after the
current goal is observed and the active verification state clears. Each episode
reports its host elapsed start, scheduled grace deadline, the first subsequent
coherent sample at or after the deadline when available, and the signal in that
sample. Transport may make a follow-up sample arrive after the grace interval.
The output also preserves observed end time, elapsed duration and
`end:'goal-observed'` or
`end:'not-observed'`. `droppedEpisodes` reports older omitted episodes. Cosmetic
rerenders and continuation preserve the same episode. This records subsequent
goal evidence without attributing a solver, actor or server validation outcome.
No solver, helper installation, challenge click, token extraction or reload is
performed. Body/main `aria-busy` and corroborated checking-interstitial hints
provide declared/inferred pending evidence, rather than a human handoff verdict.

## Ownership, coherence and costs

A handle is `{kind:'content-observation084', id, tabId}`. It is process-local and
requires the exact BrowserAccess instance, original session, original claim
object, connection, generation and ownership value. Replacing a claim with an
identically named one cannot adopt the handle. A serialized handle grants no
authority. There are at most eight retained observations per client and 64 per
coordinator instance. Local metadata TTL is ten minutes; the shorter fixed total
deadline controls useful continuation. Document/route epoch count is bounded at
12. Concurrent calls on one client are rejected before sensor dispatch.

The native tab check precedes renderer observation. A tab reported frozen or
discarded returns its native evidence without waiting for page JavaScript.
Otherwise an isolated-world synchronous bounded probe records identities before
and after, and main frame loader identities are rechecked. Native event loss and
coverage gaps are reported; native updates are metadata rather than a complete
redirect history. No document-bound MutationObserver is installed or carried
across redirects.

When a loading native sample names a different URL from the renderer, its
source relation is explicit and a bounded `tabs.get` recheck can refine it.
`coverage.nativeEvents.relevantEvents` contains up to four tab updates from
the sampled watch page. Their clocks and URL relation have their own scope.

Capture checks document identity before and after the existing reader and probes
the goal again afterward. An identity mismatch at any of these checks withholds
the captured contents and leaves the readiness task pending. If the last probe
finds another URL or document, `content.endIdentity` identifies that observation
and `source.identityState` labels the earlier sample as historical. Changed
predicates within a stable source and other conflicts downgrade the result.
`atomicWholePage:false` and
`predicateAndReadAtomic:false` explicitly describe the limit: unchanged document
identity does not make a sequence of goal and content reads atomic. Existing
`waitAndRead068` uses a selected-element contract when the task has an exact
locator. Its own cooperative timeout covers the retained handle and final
source verification. See [selected read timing](PEER068.md#selected-spa-object-waitandread068).

Every transport command is awaited. There is no host Promise.race that starts
another probe while the previous command may still run. A failed/timed-out probe
reports its phase, uncertainty and observed overrun; it does not label the site
broken or claim to cancel browser/site work. Cleanup after an uncertain command
is deferred to the own watch TTL. Normal close and detach cleanup use only exact
owned handles. No unrelated watches or tabs are closed.

The light probe covers one main light DOM document and selected text checks.
It cannot inspect arbitrary future JavaScript timers, hidden application models,
all child frames, render completion, queues as a general class, dialogs, response
headers, or the authenticity of server claims. Current Navigation Timing status
is evidence where supported. The compact result preserves its observed, zero or
unavailable status and document relation. A relevant HTTP status can suggest
`navigationStatus072` even when the DOM goal matches. Any retry decision needs
the scope and receipt for that attempt. Meta Refresh reports the declaration's
delay token and the delay interpreted by the HTML parsing rules. A sampled
document transition is separate from that declaration. An empty marker on a
different route retains the same limited task correlation and suggests
observation of the requested URL.

## Validation and platform limits

The original suite passed 46 focused tests during implementation (32 coordinator tests and 14 pure
signal tests). These are controlled-clock, injected-sensor and synthetic DOM/
transport-contract checks on Windows. They exercise source/claim boundaries,
deadlines, passive verification completion, conflicts, failure cleanup, watcher
loss, no-goal snapshots, capture coherence, pre-navigation arming, slow transport
admission and bounded verification episode feedback.

The coordinator uses portable Node and existing browser APIs and is designed for
Windows, Linux and macOS. This validation does not establish live Chrome behavior,
real provider outcomes, native timing performance, or runtime qualification on
Linux/macOS. Release integration, live checks and stable selection are separate
root-owned work; this component alone does not claim deployment.

## Navigation and entrypoint integration

`openProgressive({url, readiness:{goal:{selector:'#answer'}, capture:true}})`
creates/enrolls one own blank tab through the existing creation journal, arms the
observer before target navigation, then sends one scoped native `tabs.update`.
Its acknowledgement is a navigation request receipt, not destination completion.
The observer follows the same original tab/claim across document and route epochs.
`observationReadiness` reports the observation state and reason.
`taskPredicateAtSample` identifies the sampled predicate and `observedRoute`
shows how that sample relates to the requested URL and any explicit expected URL.
`taskPostcondition` stays `unconfirmed` when the observation is unusable or the
route is only a candidate. To accept a known alternate route, supply the
expected URL explicitly.
`setupNavigationReceipt` and `setupNavigationReceiptPersistence` report the
blank-tab navigation when available. `progressiveNavigation` and
`progressiveNavigationPersistence` report the destination attempt separately.
`lastSavedState` identifies the latest revision written by this call, including
when the final revision cannot be saved. `progressiveClaimState: "changed"`
reports a replaced claim at the final check, including a change detected while
the final receipt was being written. The receipt describes the state known at
its own revision. The original acknowledgement remains historical evidence.
Continuation requires a still-current original claim. Library calls validate a
bounded snapshot of the request before using it for setup, dispatch and observation.
Legacy `open(url,{waitUntil,timeoutMs})` remains available; it does not gain
pre-commit observation by racing a blocked `goto` against concurrent probes.

CLI: `open URL --progressive --request-file OPTIONS.json`; options contain the
same object without mandatory url, which the positional URL supplies. Attach,
setup, native-dispatch and observation budgets are separate. MCP browser `open`
accepts `progressive:true`, `readiness`, `dispatchBudgetMs`; legacy open accepts
`navigationTimeoutMs`, independently from attach `timeoutMs`.

The stateful MCP and library can continue the exact observer handle. For MCP,
replace the placeholder in the generated `browser.continueContent` example
with the latest `continuation.handle` as `request.handle`. Use the original
session and the same `tabId`. A null continuation means the observer has ended.
CLI invocations
end their coordinator-local continuation before delivery and clean their own
observer; the output explicitly says `unavailable-after-cli-exit`. The tab/claim
remains; a later CLI call may start a new live observation, without repeating the
navigation/action. For a whole delay/sampling schedule in one CLI call, use
TEMPORAL084.md. No cross-process readiness persistence is implied.

Default call/total budgets are 30000/60000 ms. Observed completed command/cycle and
capture costs guide admission of the next cycle; these estimates are not timing
guarantees. Too little remaining time returns provisional/pending evidence and a
continuation where valid, rather than intentionally starting an incomplete probe
chain. Full capture performs more work than the compact status probe. User-selected
budgets and source coverage are always reported.

Release integration and live qualification are now recorded in AUDIT084_VERIFICATION.json (local project material). The earlier focused component scope above remains a description of those specific test receipts.

Continuation and cleanup preserve an in-flight observation across other clients. A late sample retains its time-budget status. Returned history and identity can be annotated by the caller. The cleanup receipt distinguishes an explicitly closed watcher, a provider reset and a watch left to expire.

## Confirmation and recovery

Use `equals` or `rendered-equals` for the whole status in both operations.
`waitForState` accepts `exact` for a literal substring. As of 0.5.55, `actOn`
compares the whole text when the mode is omitted or `exact`. Use `rendered`
only if a substring is sufficient.
The rendered modes apply supported CSS whitespace and case transformations.
With `kind:"fill"` on an empty text control, `actOn` can use `keyDelayMs`
(1–500 ms, 1–512 UTF-16 units). Allow enough time for the sequence. Check
the actual value and a unique menu or selection postcondition. A value alone
does not confirm selection. An invalid date or a value that the native
control would silently change is refused. Page code can change a value
after dispatch. Inspect the affected record before any further action.

### Choosing evidence

| Question | Check | What remains uncertain |
| --- | --- | --- |
| What did the source contain? | Compare `readPage` with `visibility:"dom"` and `"css-visible"` in the same scope. | A text sample can omit parts of the page. Check `coverage.paintOmissions` even at the end of the scope. |
| Did the full status match? | Use `equals` for literal text or `rendered-equals` for supported CSS transformations and visibility checks. | A match cannot certify pixels. A transparent edge mask can leave a readable center. Unsupported masks, negligible opacity or a detected opaque cover can withhold confirmation. |
| What was visible? | Compare the same record in an authorized visual capture. | The screen can have changed since the text read. |
| Did the application accept the action? | Recheck the selected item or saved record and any independent acknowledgement. | A typed value can arrive through `input` without a matching `keyup`. |

After a delayed fill with non-ASCII text, `inputCaveat: "key-events-unverified"`
can accompany a missing postcondition. It identifies a possible event mismatch.
Inspect both the field and the application result in the same tab before
deciding whether another action is warranted. A verification prompt in a
control can be recognized across punctuation variants. Quoting the same
sentence in an article alone should not trigger a wait.

When a complete status is required, carry `sameTabRead.textMode` into a
passive check of the original selector and text. A previous `Not Saved`
must never be treated as a match for `Saved`. A transition also requires
the original baseline. The observation only covers the sampled instants.

For paced typing, each code point starts with a check of the retained
field, its focus chain, document and prefix. Page event handlers can move
focus during a stroke. Check the resulting field, any error and the actual
selected suggestion independently. `fieldState.valid` records native
constraint validation when available. It cannot certify application
acceptance. Avoid relying on keyup for every character, particularly
when entering composed or non-Latin text.

An `access-check-candidate` can be triggered by a restricted path and a
matching title or visible heading. A `maintenance-candidate` needs
corroborating signals. Either can occur on HTTP 200. Check the actual goal
in the original document, respect access refusals and leave required human
interaction to the user. An article quoting a prompt can be ordinary content.
For recycled rows, supply `semanticAction.recordBinding`. An observed key
change or removal during the trial, click or immediate postcheck invalidates
confirmation, even if the row is restored. The click may have run. Page
observations cannot establish which business record a handler updated.
Check a separate receipt for that record before considering a retry.

A generated prefix, contradictory accessible label or clipped status can
make a success unverified. `actOn.stabilityMs` requires a postcondition and
must be shorter than its observation budget. It samples without reissuing
the command. Check the actual record after an uncertain action.

For an incomplete probe, retry the same goal in a narrower scope before
claiming absence. For open shadow DOM use `readPage` with `composed:true`.
For a select use `semanticOptions` for labels, values and selected state.
An inert ancestor can prevent interaction even when disabled is false.
Use `frameSummary` and `readFrame050` for a scoped frame read. Before a
dialog-triggering action check the provider capabilities for `armDialog`.
A browser prompt may require native interaction. After a PDF handoff,
`providerPageClosed` does not establish native tab or group cleanup.
Reconcile identity before closing anything. Matching titles and URLs
alone do not establish ownership.

## Confirming status and input

For standalone waits `exact` means a literal substring, so `Not Saved` can
match `Saved`. `equals` checks the whole literal and `rendered-equals` checks
the whole rendered string, preserving significant preformatted and
nonbreaking spaces. In `actOn`, `exact` is whole-text equality. Request
an explicit mode for a status and preserve it on passive follow-up.

`assessmentScope` identifies the sampled goal, capture and DOM budgets in a
full observation. A probe that ran out of nodes or time can coexist with a
readable target. Check the same document, inspect a targeted scope, and use
a frame or composed read if appropriate. An empty scope leaves absence open.
CSS checks cover common clips, transparent fills and simple opaque masks.
They cannot attest to every pixel or exclude every overlay.

Paced entry checks the focused field and caret when available. It tries
to cancel an in-flight browser edit when focus leaves that field. Scripts
can still change other values. On an uncertain result inspect both fields,
the suggestions and the chosen record before any further input. Unicode
insertion can bypass keyup. A locked option can briefly become enabled.
A persistent preflight refusal records no selection dispatch.

For actions with a checked postcondition, inspect `outcomeEvidence` alongside
the dispatch and transition fields. Even a sampled stable status leaves
`serverCommit` and `exactlyOnce` unverified. If a response is lost, check
the record or operation ID before further action. A server may receive
more than one request even after a single click.

## Check a transparent or disabled target

A provider may report a positive layout visibility check on a fully
transparent control. Compare the candidate's `providerVisible`, `visible` and
`eligibility` with the actual visible control. Prefer the visible target.
For a deliberately transparent control with a verified proxy, `actOn`
accepts `allowTransparentTarget:true`. Disabled or inert controls still
block input. Recheck the intended result separately. Avoid repeating a
command whose outcome is unknown.
