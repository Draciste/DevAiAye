# Temporal observations (0.4.43)

Current integration: underlying truncated/partial data propagates to temporal status and workflow incompleteness. Explicit partial acceptance retains the original metadata and cannot accept recognized source/claim drift. Timing remains scheduled, not realtime. See [partial acceptance](BATCH047_WORKFLOWS.md).


## AI-selected timing

AI/callers choose each delay, offset and schedule independently for the current
task. There are no 0/2/10-second presets. All numerical examples below are examples
only; replace them with the chosen values or compute a schedule programmatically.
`delayMs` and `atMs` accept integer milliseconds, currently 0–3600000 per value.
The independently selected `timeoutMs` must cover the plan and browser overhead;
the default 30 seconds is a run budget, not a restriction to specific timings.
The one-hour single-run ceiling and item/result budgets remain disclosed in the
schema. Longer plans can use separate read-only schedules with explicit state;
waiting alone does not certify readiness. No arbitrary-duration infinite run is
implied by freely chosen timing.


`delayedRead(tabId, {delayMs:10000, method:'readPage', options:{}})` waits ten seconds then reads. `timedObservations(tabId, {schedule:[{atMs:0},{atMs:2000},{atMs:10000}]})` targets offsets from run start; `timing:'after-previous'` treats each `atMs` as a delay after the previous observation finishes. `runTimedCommands(tabId, {steps:[{kind:'wait',delayMs:10000},{kind:'read',method:'readPage',options:{}}]})` provides sequential waits and reads. Routes are limited to the explicit read allowlist exported as `temporal084ReadMethods`; effects require the separately journaled workflow API.

The run starts before its initial identity check. Each capture reports start/end monotonic offsets, wall timestamps, lateness, URL and document epoch. Document binding is the default. `sourcePolicy:'same-tab'` permits later captures from new documents but keeps each epoch separate; a navigation during a read yields a partial result. Claim/session changes stop the run. Temporal runs on the same session serialize by rejection (`TEMPORAL_BUSY`); ordinary external operations and unrelated clients do not participate in this cooperative lock.

The built-in `readPage` combines per-sample source checks and DOM reading in
one provider command. When returned, `rendererCapture` records Unix
milliseconds around the renderer's DOM acquisition. Host monotonic stamps
still describe the call and report its scheduling delay. A renderer stamp is
not a real-time guarantee or an independent server clock.

Defaults: 30 s global budget, 10 s per call, 4 MiB returned result budget; maxima are 1 h, 5 min and 16 MiB. Up to 100 observations or 200 commands. Increase `timeoutMs` for a long plan; no silent truncation: stopped and unavailable results are reported partial. There is no persisted resume or result artifact. Reissue only the remaining read-only work after reviewing the partial response. Awaiting a dispatched browser call is cooperative: cancellation and timeout are checked on return, so a stalled call can delay response beyond its budget. Direct JavaScript callers may pass `{signal}` as the third argument; serialized routes do not provide a remote cancellation handle. No parallel temporal run starts on the same session until the call settles. Unrelated browser operations are outside this lock.

Schema metadata is exported as `temporal084Schemas`. Method option validation still belongs to the selected underlying read route. Results show local observations only, not server truth. Designed for portable Node APIs; tests in this candidate are local synthetic tests, not live Chrome or cross-platform runtime validation.

## Commands and normal workflows

`runTimedCommands` deliberately offers reads and waits, not an unrestricted second
action dispatcher. Use existing `runWorkflow` for actions, IDs, dependencies,
journals, recovery and explicit partial acceptance. A wait is a typed step:

```js
await browser.runWorkflow(tabId, {
  runId: 'own-search',
  plan: {preset:'durable', timeoutMs:60000, steps:[
    {id:'action', kind:'action', method:'actOn',
     args:{kind:'click', selector:'#search',
           postcondition:{selector:'#search-started'}, timeoutMs:10000}},
    {id:'pause', kind:'wait', method:'waitDelay', args:{delayMs:10000},
     dependsOn:['action']},
    {id:'read', kind:'read', method:'readPage', args:{selector:'#results'},
     dependsOn:['pause']}
  ]}
});
```

Time passing alone does not make content ready. Use `observeContent` with a real
selected goal when transition readiness matters. A pending/partial observation
stops its dependent workflow steps unless the caller deliberately accepts that
partial step. Already completed actions are reconciled through the original
workflow journal, never replayed merely to recover missing output.

`timedObservations` supports both interpretations explicitly:

```js
// AI supplies any chosen nondecreasing millisecond offsets; values below illustrate one plan.
await browser.timedObservations(tabId, {
  timing:'offset', schedule:[{atMs:0},{atMs:2000},{atMs:10000}], timeoutMs:60000
});
// AI supplies an independent chosen delay after each preceding read; these values are illustrative.
await browser.timedObservations(tabId, {
  timing:'after-previous', schedule:[{atMs:0},{atMs:2000},{atMs:10000}],
  timeoutMs:60000
});
```

Identity checks and browser/provider calls take time. Offsets are requested targets,
not promises of exact-time or simultaneous captures; actual start/end/lateness and
separate document epochs remain visible. No replay, parallel overlapping captures,
or invented samples fill missed offsets. The chosen read method's own coverage
and completeness metadata remain in each retained result.

CLI generic `dev TABID --request-file REQUEST.json` and MCP browser `dev` expose
these same typed methods (request `{method:'delayedRead',options:{delayMs:10000}}`).
No separate timer process, browser extension or paid service is required.

Release integration additionally passed actual Windows Chrome timed reads at requested offsets 0/2000/10000 ms and a journaled action/wait/read fixture. Actual capture offsets include measured provider overhead. Full evidence and scope: AUDIT084_VERIFICATION.json (local project material).
When a surrounding batch requires the same origin, its origin gate applies
before acquisition and again before retaining the sample. A moved source
stops the temporal run with a partial result. The public `sourcePolicy`
values remain `document` and `same-tab`. That read policy does not
prevent the browser from navigating or sending requests.

