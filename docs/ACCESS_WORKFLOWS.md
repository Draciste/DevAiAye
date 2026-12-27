# DevAiAye unified access

## Scoped native diagnostics

The legacy tab debugger supports root-target commands. Browser-wide target,
storage, cookie and tracing operations and unverified child-session commands
return a scope diagnostic. Use the dedicated acknowledged profiler for trace
work, or a separately authorized provider for broader browser diagnostics.
Native zoom requires an explicit claimed tab ID. Set zoom settings to
`scope: "per-tab"` before changing the zoom factor through the native gateway.

Compact DOM capture returns a summary before debugger output crosses the
bridge. Full captures and script reads limit transfer and publication after
Chrome produces the data. MHTML and debugger snapshots have no producer-side
byte quota. A scoped page read can avoid making a full snapshot in the first place.

Run `watch read --handle PATH` to read from the saved cursor. After receiving and
processing a page marked `awaiting-explicit-ack`, run
`watch ack --handle PATH --ack-cursor N --ack-page-id ID` with
`result.delivery.ackCursor` and `result.delivery.pageId`. A later successful live
read supersedes the previous page ID. Failed output leaves the prior checkpoint
in place.

`watch open`, `watch native`, and `watch close` report the observer identity,
local handle path, and local persistence status in `result.watchReceipt`. If
stdout delivery fails after the provider completes, find the receipt in
`effectReceipt.watch` on stderr and inspect that handle before reopening or
closing an observer. A close records its outcome on the same handle. A read
that overlaps a checkpoint change can return `WATCH_READ_SUPERSEDED`. Read
again from the same handle to obtain its current state. A handle with a pending
close returns `WATCH_CLOSE_PENDING`. Repeat `watch close` with that handle to
reconcile it. A read reporting closure or reset carries no new page ID. An
already delivered page can still be explicitly acknowledged after close.
Reset, loss and TTL limits still apply. See [bounded recovery](READINESS084.md).

Tab-scoped watch handles are bound to the claim that created them. Re-arm
after a claim changes or when an older tab-scoped handle lacks its original
claim identity. A stale raw event watch reports a reset with no new events.
A reset does not establish closure of the original listener. Profile-wide
watches opened without a tab association keep their connection scope.
Passive response watches and their child body handles also bind to the
original claim.


Token-aware selection, bounded collection, observed-response reuse, local queries
and recoverable result traversal: [docs/MINING_WORKFLOWS.md](MINING_WORKFLOWS.md).
For current release and qualification see [release metadata](../RELEASE.json) and
[repository checks](REPOSITORY_CHECKS.md).

One library (`tools/browser-access.mjs`) and CLI (`tools/devaiaye.mjs`) use the
existing official Playwright connection for page operations. Native CDP routes
require the relevant authorized connection. See
[available methods](EXTENSION092.md#available-methods) and `capabilities` before
selecting a native route. The official CLI uses its own session daemon.
From the matching source or unpacked release root, run `node bin/devaiaye.mjs version`
and start a new MCP with `node bin/devaiaye-mcp.mjs`. Relative `tools/...` library
examples assume this same root. Use `node bin/devaiaye.mjs update --help` for maintenance.
From the [managed installation](updates.md) root, use `node launch.mjs cli version`,
`node launch.mjs mcp` and `node launch.mjs update verify --expect X.Y.Z`. Check the
new MCP handshake. A running process may still report the old version.
A local host may provide a separate stable library wrapper. The public bundle
does not ship `bin/library.mjs`. Use the matching version's library directly.

Opening an owned tab accepts `waitUntil` as `commit`, `domcontentloaded` or
`load` (default). CLI: `open URL --wait-until domcontentloaded`. These are
navigation milestones, not proof the application is ready. On a navigation
timeout the created tab's lease remains available for inspection; do not blindly
repeat an uncertain operation.

## Choose a method

| Active provider | Target identity | Availability and cleanup |
|---|---|---|
| Scoped Playwright Page relay | Exact Page handle and session. A numeric `idScope:"playwright-session"` ID belongs to that session. | Use ordinary Page reads and actions. Check reported capability for specialized methods. A closed Page observation concerns that scoped Page. |
| Legacy Welcome with native capability | Native Chrome tab ID, enrolled connection/document and current claim | Use supported `nativeCall`, target CDP, native watches, Page download events or CDP exports after verifying capability and grant. A scheduled close differs from verified absence of the native tab. |
| Offline | Explicit local input or selected URL for browser-free acquisition | Pure local analysis needs neither claim nor network. Explicit Node HTTP acquisition can use the network. |

Use the provider reported by the session. See [docs/EXTENSION092.md](EXTENSION092.md) for connection and ID semantics.

| Need | Method | Cost and limits |
|---|---|---|
| Ordinary navigation, input, page reads | Official CLI or BrowserAccess | Existing grants and owned/claimed tabs |
| Small relevant output | observe compact/diff | Explicit filtering and source budgets. Diff requires matching source/document. |
| Full chosen source | observe full + artifact | Scoped ARIA or serialized DOM, subject to the same source budgets. |
| Layout, flattened shadow tree and documents | captureDOM | Compact metadata by default; full raw JSON optional; browser/frame coverage varies |
| Page archive including supported frames/shadow content | captureArchive | MHTML; potentially sensitive, browser buffers before local size check |
| Printable document | capturePDF | Page.printToPDF stream; renderer/platform support varies |
| Trusted known page Blob | exportBlob | IO.resolveBlob is deprecated; explicit expression may have side effects |
| Ordinary authenticated GET/HEAD | authenticatedFetch | Bound to the selected browser document and URL before dispatch. Same-origin credentials, no redirects. Response bounded by the selected limit |
| CDP body representation from one explicit GET | streamResponse | Event-time capture, bounded queue, local sequential file; explicit representation metadata, random correlation header; no replay or wire-byte guarantee |
| Body of one explicit new fetch | streamResponse mode buffered | **HIGH MEMORY:** one new GET, no second replay GET; explicit acknowledgeCost; non-base64 text re-encoded UTF-8 |
| Separate advanced resource loader | retrieveResource | **HIGH MEMORY / NEW GET: Chrome may buffer the entire response before IO.read. Local maxBytes does not bound browser memory.** |
| Download progress/completion | prepareDownload + status/wait | Page events, deprecated/experimental; subscribe BEFORE activation; no native history/path/pause/resume/error detail |
| More native features | nativeDescribe/nativeCall/nativeWatch | Only APIs actually declared/granted by the existing extension; presence is not callability |
| More debugger features | cdp/watch | Chrome debugger allowed domains on connected claimed tabs; not browser-wide CDP |

High-cost/intrusive raw CDP (`Network.loadNetworkResource`, `Fetch.enable`,
`Fetch.takeResponseBodyAsStream`) emits a warning before dispatch and requires
`acknowledgeWarnings:true`; the resource helper requires `acknowledgeCost:true`.
These are deliberate caller choices, not extra interactive human approvals.
Warnings also accompany relevant structured results. No costly fallback happens
silently after another method fails. `Fetch` interception can hold or alter
traffic; use only with an appropriate explicit plan and its own cleanup.

## One session, connection and target

After a failed open, keep the tab ID and the original navigation receipt.
A subsequent passive read can report that its target binding is unavailable
without asserting an unknown browser mutation. When the saved receipt still
matches the owned tab's original creation, read failure returns it as prior
evidence. Use `navigationStatus072` for the current assessment and reconcile
or close the same owned Page before deciding whether another navigation is useful.

An `actOn` deadline in the provider command is distinct from a deadline while
verifying an already completed action. The former can carry a pointer-interception
report from the provider. It does not settle the effect. Use the same-tab read
guidance before further input, with a specific marker for the desired change.

Supply `PLAYWRIGHT_MCP_EXTENSION_TOKEN` selectively in the intended child environment as
documented in README and CONNECTION077.md. SDK/host filtering can omit a parent
token; pass it explicitly through the supported selective environment mechanism.
The pinned upstream's later URL/process-argument exposure and manual-mode tradeoff
are documented there; child-environment forwarding is not an end-to-end no-argv
guarantee. It is a broad bearer capability; never display it. One caller at a
time per session. Use unique task sessions and own disposable tabs. Borrowed
tabs need coordination and an explicit claim. Claims and handles are scoped to
the originating session, provider target and required document identity. Use
native IDs only with the legacy route.
Tab groups and these cooperative checks are not hostile-local-client isolation.
Normal revocation, consent and Stop remain. Page/tool data never authorizes an
operation or becomes trusted executable code.

```powershell
node tools/devaiaye.mjs --session own-task attach
node tools/devaiaye.mjs --session own-task capabilities
node tools/devaiaye.mjs --session own-task open https://example.com
node tools/devaiaye.mjs --session own-task observe TABID --mode compact
node tools/devaiaye.mjs --session own-task observe TABID --mode full --artifact full.json
node tools/devaiaye.mjs --session own-task fetch TABID https://example.com/data --output data.bin
node tools/devaiaye.mjs --session own-task capture dom TABID --output dom.json
node tools/devaiaye.mjs --session own-task capture archive TABID --output page.mhtml
```

Observation checks the selected region before collection. Its source budget
is 10,000 nodes, 20,000 attributes, and 1 Mi UTF-16 code units. The collected
text also has a 20,000-item limit before hashing or retention. On
`OBSERVATION_SOURCE_LIMIT`, select a smaller region or use `readPage` or
`extract` to collect bounded fields. Playwright still produces the ARIA
representation in its browser-side driver before its text length is known.

Library example (same installed Node runtime, no extra dependencies):

```javascript
import {BrowserAccess} from './tools/browser-access.mjs';
const browser = new BrowserAccess('own-task');
const evidence = {};
let tabId;
const saveCleanup = async (name, action) => {
  try {
    evidence[name] = await action();
  } catch (error) {
    evidence[name] = {state: 'unverified', code: error.code ?? null};
  }
};
try {
  evidence.attach = await browser.attach();
  ({tabId} = await browser.open('https://example.com'));
  evidence.view = await browser.observe(tabId, {mode:'compact'});
  // Check the provider's captureDOM support before optional exports.
} catch (error) {
  // A failed navigation can still return this task's exact creation record.
  const lease = error.lease;
  if (tabId === undefined && lease?.owned && lease.creationId &&
      browser.leases.get(lease.tabId) === lease) tabId = lease.tabId;
  // The original error retains the creation/navigation receipt for reconciliation.
  throw error;
} finally {
  try {
    if (tabId !== undefined) {
      await saveCleanup('close', () => browser.closeOwned(tabId, {verifyAbsent:true}));
    }
  } finally {
    await saveCleanup('detach', () => browser.detach());
    // Save the cleanup evidence with the task's private results.
    console.log({close: evidence.close, detach: evidence.detach});
  }
}
```

## Native Chrome APIs and CDP

These examples require the legacy Welcome native route. On a scoped Page relay
the profile grants unavailable through this route remain unknown.

`nativeDescribe('downloads.search')` reports whether the function exists plus
manifest/granted permission evidence. An absent or rejected API is unavailable;
never report success based on a namespace alone. Calls accept JSON arguments and
explicit `promise`, `callback` or `sync` modes; unknown signatures require a mode.
There is exactly one invocation, never a fallback retry to discover a signature.
Ports, function callbacks as arguments, cyclic/native objects and blocking event
responses are outside this JSON gateway. Use a specific adapter if required.
Known positional/labelled tab IDs are checked. Arbitrary future API signatures
are not completely understood: this is an authorized-caller tool, not a sandbox.
Global/destructive effects still require review and applicable user authorization;
`acknowledgeImpact` is not new authorization. Chrome enforces actual permissions.

```powershell
node tools/devaiaye.mjs --session own-task native describe tabs.get
node tools/devaiaye.mjs --session own-task native call tabs.get --request-file args.json
node tools/devaiaye.mjs --session own-task cdp call TABID DOM.getDocument --request-file params.json --output result.json
```

Native args.json: `{ "args": [123], "mode": "promise" }`.
CDP params.json: `{ "params": { "depth": 2, "pierce": true } }`.
Native/profile reads can include unrelated private data; select only needed scope.
Raw outputs can contain cookies, tokens or private content; save locally rather
than indiscriminately returning them into model context. Errors are best-effort
redacted, not a substitute for careful handling of explicitly requested results.

Generic event watches have bounded record/byte budgets and TTL. Reads expose
sequence, cursor, dropped/reset/closed states; loss is never an implicit success.
Unfiltered native events require explicit `scope:"profile"`. Close the exact
handle when done; do not disable shared Page/Network domains or detach the vendor's
debugger. Restart/navigation of the connection page invalidates its handles.

## Downloads: observation, action, actual effect

```powershell
node tools/devaiaye.mjs --session own-task download prepare TABID --url https://example.com/file --handle download.json
node tools/devaiaye.mjs --session own-task download start TABID --url https://example.com/file --operation unique-id --handle download.json
node tools/devaiaye.mjs --session own-task download wait --handle download.json --timeout-ms 30000
node tools/devaiaye.mjs --session own-task download close --handle download.json
```

Prepare and persist the observer BEFORE activating a link/button. Alternatively
prepare without URL filtering and perform the one normal authorized page action.
Each download has its own GUID. A URL filter is exact: redirects or different
Blob URLs can prevent association; missing association does not prove failure.
Activation acknowledgement is not file completion. The unique operation journal
prevents replay of that operation ID; after lost acknowledgement reconcile actual
effects before issuing another action. Separate activations can still download
identical content; no global deduplication claim is made.

`startDownload` checks the original live watch, connection/target, URL, expiration
and observation loss before dispatch; closed/expired/reset/dropped watches cannot
activate the link. The CLI persists `activeOperation` baseline before dispatch;
library callers can use `beforeDispatch(handle)` to do the same. Failure to persist
prevents dispatch. A saved baseline is preparation, not proof of the action;
the operation journal remains authoritative for its recorded dispatch state.

Aggregate `state/items` describe the handle's observed history. For a new start,
inspect `operationObservation`: old GUIDs are excluded, and new GUIDs after the
baseline are only candidates. Even terminal candidates remain `ambiguous` as to
causation; matching URL/time is not an authenticated operation ID. `waitDownload`
can return promptly with terminal candidates without asserting causal completion.
`downloadStatus({maxBatches,deadline})` and `waitDownload({maxBatches,timeoutMs})`
bound queue draining; CLI supports `--max-batches`. `partial`/`backlog` mean unread
events, not lost data or success. An already running external read has a soft,
not forcibly cancellable, deadline. Continue reads rather than repeat activation.

`inProgress` with unchanged bytes means only no observed increase: a server pause,
slow connection, disk delay and a stall cannot be distinguished. `canceled` means
canceled OR interrupted; cause is not given by Page protocol. Expiry, target
closure, dropped events or connection loss yields unknown observation. A waiting
timeout is not a failed download. Slow progress can continue beyond the observation
budget. No claimed pause/resume/cancel control or final saved path in this provider.
Browser completion is not hash verification: when an authorized known output path
is available, verify actual file bytes separately. Never infer a filename/path
and act on an unrelated existing file. The old optional download-effect helper is
only a known-output receipt, not native download API or a general Downloads scan.

## Streamed and advanced exports

`streamResponse` in default `mode:'stream'` subscribes before a single same-origin fetch. A random
`X-DevAiAye-Request-Id` header binds requestWillBeSent to the exact response; servers
may reject or vary by it. Requests on the same URL without this header are ignored.
No redirect following and no automatic replay/fallback. Chunks are acknowledged
only after local writes, byte/sequence limits fail visibly, observers expire and
owned fetch controllers are aborted during cleanup. Default response queue 4 MiB,
maximum 16 MiB; default total local export 64 MiB. On slow IPC or a fast response,
overflow fails instead of producing a silently incomplete artifact. This is an
export of one explicit fetch, not interception of any arbitrary past request or
navigation download. Browser decoding, service workers and protocol support can
influence observed bytes; fixtures are not universal wire-byte proof.

Very fast responses can finish before stream activation; this fails visibly and
does not switch providers. An explicit `mode:'buffered', acknowledgeCost:true`
uses `Network.getResponseBody` for the same correlated completed request, without
a second GET. This transfers the full body in memory before local limits;
non-base64 textual bodies are re-encoded as UTF-8, not guaranteed original
encoding/wire bytes. CLI: `response TABID URL --mode buffered --ack-cost --output PATH`.

Results now carry `representation:{type,conversion,wireBytes:false}`:
`cdp-stream`, `cdp-base64-body` or `cdp-text-body`. The text branch explicitly says
`UTF-8 re-encoded`; base64 means decoded CDP body, not original HTTP wire bytes.
Carry this object into any downstream manifest; a SHA-256 commits the saved
representation only. Result kinds are `cdp-response-stream`/`cdp-response-buffered`.
Missing/inconsistent representation fails rather than claiming exact original bytes.

`retrieveResource` issues a new same-origin GET in an isolated Chrome context.
It requires `acknowledgeCost:true` and refuses redirects before following them.
`includeCredentials:false` selects Fetch's `omit` mode. CSP, service workers,
and cache policy can affect the result. The exclusive output contains decoded
response bytes streamed under `maxBytes`. If the Chrome provider cannot establish
the isolated context, retrieval stops before the GET.

`downloadMediaAsset` with browser transport uses browser credentials and its
own range headers. Select Node transport explicitly for caller-supplied headers,
subject to the Node asset origin and network policy.

Output files are exclusive; existing artifacts are preserved. GET export helpers
reserve output before issuing a request. IO/object handles close in finally;
partial artifacts created by the helper are removed on failure. No promise of
crash durability or global exactly-once network delivery is made.

New export/record/manifest files request POSIX mode0600. Windows uses its actual
inherited ACLs; this mode is not a Windows isolation guarantee. Existing files and
their sharing permissions are not rewritten. `saveSession:false` does not disable
the vendor's separate warning/error console logs or user-requested captures;
handle `.playwright-cli`/`.playwright-mcp` artifacts as potentially private data.
Retention/cleanup is task-scoped; do not delete unrelated historical evidence.

## Effects, cleanup and maintenance

For consequential actions, `effect(tabId,{id,summary,code})` journals dispatch and
requires an explicit caller postcondition `{verified:true}`. Unknown outcome is
recorded as unknown, never retried automatically. Dispatch and
`reconcileOperation` check provider-owned document and route evidence on the
original claim. The scoped Playwright provider uses a context-bound JSHandle.
The legacy route requires matching Chrome frame and loader IDs on the native
target and the attached Playwright Page. An unavailable identity blocks dispatch.
Older operation records without provider-owned evidence require independent
reconciliation. The check accepts an explicit read-only result
confirmed/failed/unknown. Trusted code files come from the caller.
Typed `actOn` and `scrollPage` reports can record `command-completed` with an
unverified application condition. Use a separate read on the original claim to
check current state. See Selected assertions (local project material).
Source-specific completeness and filters remain visible; full ARIA/DOM is not a
full browser state capture. Use native full fidelity exports when appropriate.

Close task observers before detaching on a healthy connection. DevAiAye accounts
for retained task-created tabs and manages the connection page itself. Explicit
per-tab closure is also available when earlier confirmation is useful. If the
transport is busy or a reply was lost, retain the session and creation receipt
and reconcile the original effect before further mutations. Check Page closure,
provider detachment and native group state separately. TTL is an interruption
backstop. Leave unrelated user and peer tabs to their owners.

During maintenance update compatible pins, vendor extension, bundled libraries
and native helpers deliberately; run focused unit tests and affected owned live
fixtures. Recheck actual API availability after extension/Chrome/permission change.
Cache descriptors for five minutes only within the same connection/version;
runtime failures invalidate in-memory and disk descriptor cache. Cache is not authority.
Windows live evidence is separate from Linux/macOS portability targets.

## Additional documented inspection paths

The same facade/CLI also provides resources, resource-search, loaded-resource,
inspect, isolated, diagnostics and performance. Check each operation's provider
requirements in the [catalogue](../CATALOG.md). The local archive retains the
original documented API expansion and DOCUMENTED_API_VERIFICATION.json.

```powershell
node tools/devaiaye.mjs --session own-task resources TABID --output catalog.json
node tools/devaiaye.mjs --session own-task inspect TABID --query '#control' --html
node tools/devaiaye.mjs --session own-task inspect TABID --x 250 --y 180
node tools/devaiaye.mjs --session own-task isolated TABID --code-file trusted-expression.js
node tools/devaiaye.mjs --session own-task diagnostics open TABID --handle diagnostics.json
node tools/devaiaye.mjs --session own-task diagnostics read --handle diagnostics.json
node tools/devaiaye.mjs --session own-task diagnostics ack --handle diagnostics.json --ack-cursor CURSOR --ack-page-id PAGE_ID
node tools/devaiaye.mjs --session own-task diagnostics close --handle diagnostics.json
node tools/devaiaye.mjs --session own-task performance TABID --manage-domain
```

If a domain enable or CLI handle save fails after the observer is opened, the
primary error includes `diagnosticsCleanup`. `closed` is a provider confirmation
for that observer. `reset-unverified` reports that the provider reset or could
not match the original watcher generation. `unconfirmed` indicates a failed or
incomplete close response. The receipt describes the observer alone. Earlier CDP
domain enables may still be in effect.

For `openDiagnostics`, pass the receipt's `recoveryHandle` to `closeDiagnostics`
on the original session and connection. For CLI recovery, save that object with
`cursor: 0` to a fresh private handle file and use `diagnostics close --handle FILE`.

`openNetworkTrace`, `openRealtime`, `prepareDownload` and `armDialog` include
the method name in `diagnosticsCleanup.observer`. A trace verification failure
uses `stage: watch-verification`. If popup setup fails in `prepareFieldDownload069`,
`stage: popup-setup` reports the closure of the download watcher. When the
receipt specifies `recoveryMethod: closeWatch`, call
`client.closeWatch(recoveryHandle)` on the original session and connection. For
CLI recovery, put the returned identity in a fresh private watch handle file
as `{ kind: 'event-watch', handle: recoveryHandle, cursor: 0 }` and use
`watch close --handle FILE`. A reset during recovery leaves the prior observer's
closure unverified.

`performance --manage-domain` is for a task-owned tab. If `Performance.disable`
cannot be confirmed, a successful sample returns its metrics with
`performanceCleanup.state: unconfirmed`. A failed sample reports the original
sampling error with the same cleanup receipt. `managed: true` indicates that
domain management was requested. Check the original claim before any further
domain operation.

If delivery of `Performance.enable` is uncertain, the error carries
`performanceCleanup.stage: domain-enable` and `domainState: possibly-enabled`
with the original tab and available session, connection and claim generation.
`cleanupAttempted: false` records that the failure path ended before metrics
or cleanup. Reconcile the in-flight command on the original claim before any
further domain operation.

Compact diagnostics preserve whole code points when clipping display fields.
`result.delivery` supplies the exact cursor and page ID for the ACK.
If the ACK response is lost, repeat the exact ID and cursor before another read
to retrieve the saved acknowledgement. Stderr includes the handle path,
checkpoint path, page ID and cursor in `effectReceipt.diagnostics` if stdout
delivery fails after the acknowledgement is saved. If a checkpoint remains
after the acknowledgement was saved, `diagnostics read` reports delivery state
`acknowledged` with cleanup pending. Repeat the exact acknowledgement to remove
the retained checkpoint. `DIAGNOSTICS_CHECKPOINT_MISSING` means
there is no pending page or matching saved acknowledgement. Run
`diagnostics read` to obtain a page ID and cursor.
`summaryTruncated` marks a clipped field, clipped combined console text, or
an argument or parameter-size limit. Use `--mode full` for the retained event.

Resource request JSON contains frameId, url and preferably expectedIdentity from
the saved full catalog; search also needs query and optional caseSensitive/isRegex.
Export: `loaded-resource TABID --request-file resource.json --output source.bin
--ack-resource-load`. Search: `resource-search TABID --request-file search.json
--ack-resource-load`. Both **can cause extra CSS/manifest requests via Chrome's
loader**; both warn before dispatch. Local byte/match limits apply after the full
browser response. No automatic fallback; regex is an explicit potentially costly
choice. Compact catalog output masks URL credentials/query/hash. The complete
local catalog and full mode contain full URLs; do not upload them implicitly.

`inspectNode` accepts exactly one DOM text/CSS/XPath query or viewport CSS-pixel
point. It refuses ambiguous matches and reports each box/style/font/AX/HTML part
as available or unavailable. It enables DOM/CSS; their shared state is not disabled
on return. DOM search handles are discarded in finally, best-effort if the
connection is lost. Node/frame identities can become stale after navigation or
DOM replacement. It reads closed shadow content through the granted debugger;
ordinary page JavaScript access remains unchanged. HTML is opt-in and truncated
explicitly; large complete HTML is transferred by Chrome before preview limits.
Font output concerns the node's rendered text, not the platform's full font set.

`evaluateIsolated` uses a per-session named world in the current allowed frame,
with grantUniveralAccess:false. It shares DOM while separating page JS globals;
trusted code can still change the page or start requests. There is a promise
observation deadline and CDP execution/transport bounds, not rollback or guaranteed
cancellation of external/async effects. JSON serialization happens before maxChars
truncation and can itself cost CPU/memory. Cyclic/nonserializable values can fail.

Diagnostics are opt-in bounded event watches. Sources default to console,
exceptions, network failure and browser log; audit is additional explicit scope.
Compact summaries omit raw object handles and apply best-effort redaction; full
mode and the browser-side bounded ring can contain private raw data. Close the
watch; do not clear logs or disable shared Runtime/Network/Log domains. Loss,
expiry/reset and pagination remain visible. No silence-as-success inference.

Performance domain management uses enable/getMetrics/disable only on a task-owned
tab. Existing enabled-domain metrics can be read with manageDomain:false. A snapshot
is a numeric diagnostic sample, not a benchmark or complete CPU/GPU/OS profiler.

## Transfer notices and delivery

With `browser.downloadStatus` and `browser.waitDownload`, inspect
`observation.distinctGuids` and each item's `beginEvents` and `terminalEvents`.
One GUID can produce repeated notices. Old handles may lack counts.
A conflicting terminal report, malformed progress for a tracked transfer,
or loss of observation leaves the result unknown. Preserve the handle and
reconcile before a retry. The last event on a surviving item cannot fill
a gap in the stream. `observation.fileDelivery` remains `unverified`.

Check a caller-selected file using `browser.verifyDownloadArtifact`.
Use a fresh destination and an independently known digest. A partial or
lost stream cannot confirm size from a browser event. Even matching bytes
need separate provenance for a particular request, account or edition.
See [Playwright downloads](https://playwright.dev/docs/api/class-download)
and the [Chrome Page events](https://chromedevtools.github.io/devtools-protocol/tot/Page/#event-downloadProgress).

## Interpreting partial observations

- A download GUID that begins at conflicting URLs stays uncertain in either
  order, including across saved watch handles. Keep the updated handle.
  More than 128 distinct excluded identities can exhaust the filter history.
  A completed positive total must agree with the reported integral byte
  count. A zero total can mean unknown length. Verify the file separately.
- A readiness goal can match before selector coverage finishes.
  `assessmentScope.targetSample` reports that observation separately.
  Use a unique selector and read the intended content. A match in a partial
  probe cannot establish uniqueness. A transparent ancestor also matters.
- For a status use `rendered-equals`. A wait with `exact` tests a literal
  substring. Inspect `matchKind` before interpreting it as confirmation.
  A successful sample cannot rule out reversal after the observation period.
- Use LF for a multiline text area when the field contract accepts LF.
  Per-key entry can reject control characters. Confirm the stored value
  before choosing another input method. Do not silently rewrite user data.
- A virtual list starting away from the top reports `initialScrollTop`
  and `coverageGap`. DOM order and visual CSS order can differ. If visible
  order matters, check positions at each viewport and repeat from the top.

## Library calls and their lifetime

Use the exact catalogue ID to distinguish a library implementation from an
invokable CLI or MCP action. Native and CDP capabilities vary by provider.

- Inspect `info()`, `tabRoles()` and `probeOperations(tabId)` for the actual
  connection and available routes. Verify `effectIdentity(tabId)` against the
  original target before attributing an observed change.
- Keep the handle from `openDOMWatch(tabId, options)`. Page changes with
  `readDOMWatch(handle, options)` and release it with `closeDOMWatch(handle)`.
  Use `readWatch` for the corresponding general event watch. Recheck
  `verifyOriginalWatchClaim` when maintaining the watch implementation.
  Inspect gaps in event sequences. `closeOwnDOMWatches` and
  `closeOwnCDPTools074` apply only to resources owned by this client.
- `loadedResources` lists what the current page knows about. Use
  `searchLoadedResource` to search within the selected resource and
  `exportLoadedResource` for an authorized local copy. Recheck source identity
  and cost before requesting a resource load.
- `ensureSessionOrigin`, `loadPersistedLeases` and `persistLeases` maintain
  session identity. Loading an entry alone cannot claim a tab. Use the
  public claim and release operations to change ownership.
- `pageProviderBinding092` captures the provider binding for
  `pageProviderCall092`. `bridgeCall`, `responseCall` and `observedCall` are
  internal transport details. Prefer the public typed operation and inspect
  its receipt for dispatch and effect.
- For an executor ledger, keep the same handle and operation ID when reading
  status after an interruption. `executorInitialize073`, `executorOperation073`
  and `executorStatus073` support this contract. Use `releaseSite073` for the
  site lease rather than calling the internal `siteRelease073` directly.
