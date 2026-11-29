# GoogleChrome mechanisms: optional diagnostics

DevAiAye 0.4.30. All operations are explicitly invoked by AI/user; none run on
ordinary attachment. Discover exact signatures with `catalog --method ID`.
Browser operations use the existing selected/claimed Chrome tab; local analysis
uses the existing parity dispatcher. Source pins and adaptation decisions:
research (local project material),
performance (local project material),
offline/extensions (local project material).
Qualification: AUDIT071_VERIFICATION.json (local archive material) (when completed); this guide is not proof.

## Attributed performance observations

- `browser.startVitals071(tabId, {capacity:500, ttlMs:60000, retention:'recent'})`
  returns a **handle** for this caller's owner UUID, connection and document.
- `browser.readVitals071(handle, {offset:0, limit:50, stop:false})` reads a bounded
  retained window. `stop:true` flushes/disconnects first and freezes that window
  for subsequent paging. Sequence numbers reveal eviction/window movement.
- `browser.closeVitals071(handle)` stops and disposes only that session.

CLI/MCP: start uses dev tab+options; read/close use dev tab+handle+options. Keep
the original handle after uncertain dispatch; do not blindly start another owner.
An error during start retains recoveryHandle. A new BrowserAccess instance in
the same connection can explicitly use an original valid handle.

The raw candidates include paint, LCP element size/tag, layout-shift sources,
interaction event processing and interaction IDs, and long-animation-frame
script timing. **They are not official LCP/CLS/INP metric calculations.** The
upstream library's public observers do not expose a complete unsubscribe API;
our independently implemented observer can be stopped in an attached user page.
BFCache restoration is marked as a segment; it is not a new certified metric.
Pre-start buffered entries are marked. First hidden visibility is not retroactive
proof of complete collection. Missing/failed APIs remain explicit, not zero.

Default recent retention keeps the last capacity entries; explicit prefix keeps
the first entries. Capacity 1..5000; page limit 1..500; at most 8 retained/active
owners in a document, with no automatic eviction of another owner. Script source
URLs are opt-in (`includeScriptSources:true`), bounded and potentially sensitive.
Per-record attribution flags and discarded/browser-loss metadata expose limits.
Page-realm state/APIs can be altered by the site; UUIDs isolate cooperative users,
not a hostile page. No page text, cookies or network payloads are collected here.

Detach attempts cleanup for owners started by that BrowserAccess instance; a
timer (1s..5min; default 60s) is backup. Page suspension, background throttling and
BFCache can delay it, and navigation may make the original document inaccessible.
Closing one's disposable tab removes that document. Preserve partial/unknown
cleanup rather than inferring every old observer disappeared.

## Offline/service-worker/cache state

`browser.offlineSnapshot071(tabId, {limit:20})` reads the current main document's
controller/registration states and CacheStorage count; no cache bodies, keys,
queue contents or replay requests are acquired. Unsupported/rejected/timeout/
invalid result are distinct. Counts are scoped to the visible storage partition.
The browser online hint is not endpoint reachability.

Expand with `includeCacheNames:true` and/or `includeWorkerURLs:true`, plus
`acknowledgeSensitiveNames:true`. Requested original metadata is returned locally
with bounded strings/truncation flags; names, paths and queries can contain
sensitive identifiers or secrets. No silent URL rewriting. Use registrationOffset
and cacheOffset for more rows. Each call is a new non-atomic snapshot and native
list acquisition precedes projection. This does not establish which registration
handled a request: combine with existing trace cache/fromServiceWorker evidence.
It does not register/unregister workers, delete caches or dispatch network calls.

`local.analyzeOffline071({observations:[{item:1,event:'queued'},...]})` detects
order/duplicate anomalies in caller-supplied queue events, with paging. These
labels are not independent observation, current queue membership, server success
or exactly-once delivery. Workbox can dequeue before a replay and restore on a
thrown error; HTTP/application failure need not equal a thrown fetch error.

`local.diagnoseExtensionLifecycle071({manifest:{...}})` checks selected background
declarations and MV2/MV3 mismatches. It is neither full manifest validation nor
proof of installed/active workers. Existing native.describe and addon tools own
actual API/permission/inventory checks; generated declarations grant no rights.

## Explicit compute/readback check

`browser.probeCompute071(tabId, {backend:'both', acknowledgeCost:true})` executes
a tiny fixed Wasm module plus selected CPU and/or WebGPU u32 workload. Options:
workItems 64..65536 (default4096), iterations1..20 (default3), warmup0..5 (default1),
timeoutMs100..30000 (default10000). **HIGH COST relative to a metadata check:**
allocates owned buffers/device and performs work. No models/downloads required.

Output separates API presence, adapter/device acquisition, actual dispatch and
readback verification, preparation time, warmups and measured sample times.
Every output element is checked. Own buffers/device are destroyed, including a
late device after timeout. Missing or failed GPU is not silently replaced by CPU.
No browser/profile flags, installed drivers, renderer or existing device changes.

Multiple GPUs: `powerPreference:'default'|'low-power'|'high-performance'` selects
the browser's adapter preference for probeCompute071. The optional
`browser.probeComputeAdapters071(tabId,{preferences:['low-power','high-performance'],
acknowledgeCost:true})` runs selected preferences sequentially and retains each
actual result. Different preferences may return the same physical/virtual/software
adapter. WebGPU does not enumerate all GPUs or select by PCI/index; strings are
not unique/stable identities. distinctPhysicalGPUs remains unknown. Keep host
GPU inventory, VM-exposed adapters and actual browser execution evidence separate.

This small workload does not certify inference, hardware acceleration, compositor
output, general driver quality or sustained workloads. Adapter strings can be
masked; fallback/unknown remain explicit. GPU times include transfer/readback,
CPU times measure a host loop: no invalid speedup ratio. Browser thread/driver
hangs cannot be preempted by JavaScript's cooperative deadline. Current platform
metadata and source identity accompany results.

## Repeated-run baseline from existing Lighthouse comparison

`local.summarizePerformanceBaseline071({files:[...], acknowledgeCost:true,
warmupCount:0, minSamples:3})` retains existing Lighthouse comparability, units,
selected flow-step and budget checks. It adds explicit leading warmup exclusion,
quartiles and MAD-based outlier candidates; candidates are never silently removed.
Warmup files are identified but not read. A zero MAD leaves outlier classification
unknown. Incomparable/missing/insufficient samples yield inconclusive budgetOutcome
even when the underlying raw comparator supplied a within-budget observation.

No browser launches, remote uploads, scheduler or background baseline is added.
Equal reported configuration cannot prove equal cache/content/load. Existing
full Lighthouse result artifacts and comparator remain available.

## Deliberate non-adoptions

Source study is not an instruction to install every project. The active launcher,
Lighthouse/stack advice and current fixture infrastructure already cover much of
the reviewed functionality. Webstatus/ChromeStatus are useful data references,
not a new local knowledge mirror. Ripunzip/fetchchromium do not fill a current
browser-control gap; Android TWA, dialog polyfills, old Audion and ambisonic
rendering are not substitutes for the existing desktop/media observers. Their
source principles/limits are recorded without adding redundant runtimes.
