# Disruption and resource-amplification defenses

On-demand guide for DevAiAye 0.4.26. These mechanisms extend
[docs/HARDENING066.md](HARDENING066.md); they do not classify a slow or broken website as
malicious. Preserve source, scope, incomplete coverage and uncertain effects.
An exceeded budget establishes a processing boundary, not attacker intent.

## Research applied to concrete boundaries

Official guidance and first-hand upstream reports were compared with local source.
Related upstream failures are examples of a class, not proof of local exposure.
Detailed research: network (local project material),
event flooding (local project material),
disruption signals (local project material).

- **Algorithmic amplification:** expensive regex/schema matching, deep JSON and
  huge inputs can monopolize an event loop; a timer on that same loop is not a
  preemption mechanism. Existing page-tool schema workers and outer CLI deadlines
  are retained and tested. No claim that every selector or page getter is isolated.
- **Executable-looking data:** getters, `toJSON`, coercion hooks and Proxy traps
  can make validation or error reporting itself perform work. Selected Node data
  boundaries now reject native-detectable Proxy objects before reflection, validate
  limit options as inert data and select error fields through descriptors. CLI/MCP
  error and receipt formatting does not execute such hooks. Unsafe omitted CLI
  metadata produces `reporting.state=partial` instead of suppressing safe recovery.
- **Event and identifier floods:** retain both payload and record-count bounds.
  General watch copies bounded inert event data before JSON serialization, reports
  rejected/dropped records, and preserves source/sequence gaps. Response streams
  stop after 10,000 chunks; observed request maps/headers and late callbacks are
  bounded. Close/expiry cannot be undone by a delayed response callback. These
  controls start after Chrome created/delivered the event, not before its producer.
- **Slow drip and stalled delivery:** absolute asset deadlines cover headers,
  redirects and body consumption. A response has an error observer immediately,
  including the interval before the consumer starts. Byte checks precede selected
  chunk copies/base64 decoding; partial output never becomes a complete download.
  Node's identity/raw content-encoded transfer path does not silently decompress
  gzip supplied despite the identity request. Browser/native producers can allocate
  or decompress before this integration sees their data.
- **Decompression bombs:** `compareVisual` now preflights PNG chunk structure and
  exact filtered IDAT length derived from IHDR, including all seven Adam7 passes,
  before invoking pngjs 7.0.0. Its interlaced path otherwise uses unbounded
  `inflateSync`. Preflight streams/counts 64 KiB output blocks without retaining a
  full extra decoded buffer, rejects excess/short/corrupt data and has a cooperative
  30-second deadline. The subsequent pngjs decode is separate, so decompression CPU
  work is repeated. A benign 1 MiB test expansion under a 1-pixel header demonstrates
  the rejection; no genuine OOM is induced. The bound is image-derived (up to nine
  filtered bytes per permitted pixel), not total RSS, CPU or native decoder safety.
  CRC and full PNG semantics remain the decoder's responsibility. Success includes
  `pngPreflight` receipts; rejection carries diagnostic and defense metadata.
- **File replacement/growth and special files:** bounded descriptor reads/stat
  checks replace selected read-then-check paths. JSON/text inputs precheck regular
  targets, with nonblocking open where the platform offers it; recipe registry and
  capability caches are bounded before parsing. Source recipe/sample validation
  runs before serialization, assertion access and hashing. These are not universal
  syscall deadlines, a filesystem sandbox or a hostile-administrator boundary.
- **Output backpressure:** an unread MCP stdout can accumulate pending replies even
  if individual requests/results are small. The supported SDK stdout facade charges
  accepted bytes until write completion and bounds pending writes/drain listeners.
  Default queue: 4 MiB / 256 writes. Explicit environment overrides:
  `DEVAIAYE_MCP_OUTPUT_MAX_BYTES` (1..134217728) and
  `DEVAIAYE_MCP_OUTPUT_MAX_WRITES` (1..4096). These are queue budgets, not per-result
  size or total process/OS pipe memory. Saturation, stream error or unexpected close
  yields one bounded stderr diagnostic and closes the protocol/process so pending
  callers cannot wait forever. Effects of already-running operations remain unknown.
  Tiny input fragments coalesce into bounded slabs; MCP fatal input rejection also
  stops remaining frames in the same chunk. The standalone input guard can retain
  its deliberate recover-after-line mode for other callers.
- **Misleading lifecycle and success:** timeout, debugger pause, process crash,
  navigation churn or apparent page success require independent observations.
  A returned command or client closure does not establish cancellation/rollback.
  Do not silently kill unrelated tabs/processes, resume another debugger, replay an
  effect, disable host protection or attribute a server attack from one symptom.

## Full routes, reporting and AI decisions

General `watch.open` retains its existing byte/connection budgets and adds explicit
`maxEventNodes` (default 10,000; 1..500,000) and `maxEventDepth` (default 32; 1..128).
Open/read return actual `eventBounds`; larger settings carry **HIGH OVERHEAD** in
the result. Old watches without that metadata say unknown, not retroactively
protected. Shared acyclic references are representable; true cycles/accessors and
unsupported types are rejected. Request fewer records per read when a complete
large event would exceed the enclosing transport budget. Larger acquisition does
not eliminate event-producer, browser or transport limits. Captured omissions are
not recoverable by merely expanding an already-lost result.

Generic data rejections and PNG preflight failures include `defense` with control,
scope, reason and `maliciousIntent:'not-established'`. Existing dropped/rejected,
chunk-failure, partial-file and uncertainty fields remain visible. A `preflight-
passed` receipt establishes only the checks named there, not safe content, absence
of malware, authenticity, semantic correctness or reliable telemetry from a page.

Offline `assessHostileSignals067` accepts at most 64 explicit symptom/source labels
and selected caller-reported defenses. It separates page claims from reports of
independent confirmation, conflicting reports, proposed next choices and unknown
effect state. It collects nothing, authenticates no source and applies no action.
Source labels and `defensesApplied` are assertions supplied by the caller, not proof
that a defense ran. Keep exact receipts outside the label summary when needed.

Example:

```json
{
  "observations": [
    {"symptom":"pending_operation","source":"browser_protocol"},
    {"symptom":"deadline_exceeded","source":"tool_transport"}
  ],
  "defensesApplied": ["transport_deadline","owned_process_cleanup"],
  "dispatch": "attempted_effect_unknown"
}
```

Discovery: `catalog --method local.assessHostileSignals067`, then `schema
assessHostileSignals067`; use the existing local artifact/CLI/MCP facade. No always-
on scanner, automatic site blacklist, mandatory whole-page scan or added permission.

AI choices depend on evidence: inspect a receipt/actual effect; compare host headroom,
AV/firewall, browser, transport and site state; use a smaller source-bounded read;
select an explicit larger supported budget or artifact/raw route; recover a suitable
owned target; or report that this path cannot proceed. Keep unrelated sessions and
resources intact and do not retry an uncertain action to obtain another result.

## Qualification and residual risk

Evidence: AUDIT067_VERIFICATION.json (local project material). Controlled loopback,
inert fixtures, real owned Chrome and actual MCP/SDK subprocesses are distinguished.
The real browser test enters an unresolved page promise, observes the outer native
CLI deadline and then verifies a separate owned page still works. It does not prove
cancellation of every page operation or installed-extension transport behavior.

Popup/worker storms, endless main-thread loops, native codec/GPU vulnerabilities,
renderer/browser exploits, upstream browser event queues and OS kills remain
outside these local data bounds. Closing a protocol connection cannot guarantee
in-process reporting after a fatal runtime/OS failure. Existing current dependencies,
browser/OS isolation and updates remain relevant; this wrapper is not their patch.
Node can detect its own Proxy objects here; equivalent detection/preemption is not
available for every object or producer in browser execution contexts.

No network/host diagnosis implies malicious intent. A broken application, third-
party outage, VM resource pressure or legitimate expensive work can look similar.

Primary sources and first-hand examples:

- [Node event-loop/ReDoS/JSON guidance](https://nodejs.org/learn/asynchronous-work/dont-block-the-event-loop),
  [Node Proxy detection](https://nodejs.org/api/util.html#utiltypesisproxyvalue),
  [Node streams/backpressure](https://nodejs.org/api/stream.html),
  [Node zlib](https://nodejs.org/api/zlib.html).
- [OWASP resource consumption](https://api-security.owasp.org/editions/2023/en/0xa4-unrestricted-resource-consumption/),
  [PNG representation/Adam7](https://libpng.org/pub/png/spec/1.0/PNG-DataRep.html).
- [Playwright blocked-loop screenshot report #36702](https://github.com/microsoft/playwright/issues/36702),
  [Puppeteer request-map growth report #9186](https://github.com/puppeteer/puppeteer/issues/9186),
  [MutationObserver queues](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver/takeRecords).
- [MCP UriTemplate ReDoS advisory](https://github.com/modelcontextprotocol/typescript-sdk/security/advisories/GHSA-cqwc-fm46-7fff):
  local pinned SDK is 1.32.2, outside that advisory's affected range; this particular
  advisory is research context, not a newly demonstrated local exposure. Stdio
  operation also must not be conflated with unrelated HTTP/OAuth transport flaws.
