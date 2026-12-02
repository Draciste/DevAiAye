# Observation and evidence

<a name="observation"></a>
<!-- guide: OBSERVATION059 -->

# Observation and capture preparation (059)

These portable methods are integrated into BrowserAccess, the developer dispatcher and progressive catalogue; registration alone does not establish current browser availability. `browserObservation059Methods` and `browserObservation059Schemas` expose `inspectPageState`, `observePageTransition`, and `prepareCapture`. All require an active same-session lease and check source identity around operations. They use the existing `targetCode`/`run` route, not a separate browser engine.

`inspectPageState` reports main-document lifecycle, focus, selection metadata, scroll geometry, viewport, frame and graphics-element counts, font set status, explicitly unobserved cache/BFCache status, page-visible display-capture policy if available, and password-field count. The default omits text and field values. An explicit target can read a text prefix. `includeValue` can materialize a full value through a getter even when the returned representation is bounded or hashed. Password fields and graphics counts are signals only. Policy API availability and meaning vary. DOM queries can inspect more nodes than their compact output reveals. Main-world APIs and prototypes can be patched, and page code or getters may have effects.

`observePageTransition` samples these bounded representations 2–20 times, with an interval and deadline, returning first/last differences and actual count. It installs no observers. Intermediate changes can be missed, and a slow operation can overrun the deadline. No sample certifies continuous stability.

`prepareCapture` scrolls the explicitly selected document or unique main-document container, using a finite step/time budget; optional output paths invoke existing `captureParityVisual` per step. It returns temporal positions and individual capture receipts, not a stitched image or proof of logical completeness. Capture and DOM work can exceed the nominal deadline while an operation runs. Current scroll end does not establish completeness; nested scroll containers, lazy loading, virtual rows, sticky elements and temporal changes can cause omissions or duplication. The temporary page ownership marker must still identify the same element and source before restoration; cleanup and restoration report their outcome. If initialization loses its response, owned-marker cleanup is attempted, while the original position and restoration remain unconfirmed. Failed captures report unknown effects and categorical errors. Failed commands can have unknown effects; application side effects are not undone. Do not use output paths containing sensitive data in logs. Screenshot cost and sensitivity follow `captureParityVisual`.

`inspectEventInterference` now includes paste, input, selection, focus and visibility types by default, and an optional maximum of 16 parent elements. Results distinguish requested slots, actually queried targets and absent ancestors. Ancestors are traversed from the initially bound remote element; replacement of the selected element is reported as target-changed. Event metadata is not proof of cancellation or source attribution. This is a main-document light-DOM sample, not an entire composed path, frames, shadow roots or all delegated handlers. Prototype patching can invalidate inspection. Group cleanup remains separately reported.

Synthetic checks and actual Windows Chrome qualification are recorded separately in AUDIT059_VERIFICATION.json. Other providers/platforms remain unqualified for these new paths.


Optional `target` on state/transition accepts `{selector, includeValue?, maxNodes?, maxChars?}`. A unique main-document target is required for a fingerprint; missing and ambiguous matches are reported. It records geometry, editability, selection-anchor containment and bounded ancestor depth. Descendant text-node prefix traversal skips script/style, caps visited nodes and UTF-16 code units, and hashes the exact little-endian code units with browser WebCrypto SHA-256. It reports malformed UTF-16 and conservative coverage; these are prefixes, not full-content hashes. `includeValue` explicitly fingerprints an input or textarea prefix; password and hidden inputs remain excluded. Native input value access can materialize the entire value before prefixing. The DOM, page prototypes and crypto can be patched, and the page could change while sampled. Snapshot components are not atomic and target identity across samples is not guaranteed. Unsalted hashes of low-entropy text or values can be guessed; treat them as sensitive. No raw selected text or value is returned. When crypto is unavailable, the fingerprint is unsupported. For target observation, consecutive sample differences expose intermediate changes including a value that returns to its initial value; changes between samples remain invisible.

Fingerprint algorithm labels include the encoding: sha256-utf16le-code-units cannot be compared directly to a UTF-8 payload hash. wellFormed describes the sampled prefix only; a character limit can split a surrogate pair even when the full source is well formed. Prefix status is not a source-wide Unicode verdict.

Release 0.4.19: prepareCapture uses native finite scroll geometry and native instant scroll commands, so ordinary form names and CSS smooth behavior do not corrupt the position record. The browser may still clamp or snap positions; restoration is a point-in-time check, not a promise against later application/user changes. Each action reports call count and elapsed host time, including surrounding guards; these are operation calls, not transport-call counts or billed-token measurements. Transition sampleTimings report actual start/end milliseconds in one host monotonic domain, separately from requestedIntervalMs.

Canvas counts, geometry and text fingerprints do not measure pixel stability. Use visual capture for rendered-content evidence.

<a name="scoped-observation"></a>
<!-- guide: OBSERVATION082 -->

# Reuse the original acquired observation

`observeAria(tabId,{selector,maxItems?,selectorWaitMs?})` provides a typed
compact accessibility snapshot of a uniquely selected region. It uses the
same bounded acquisition as `observe` and creates no observation handle.
Choose a narrow selector to reduce acquisition work. A lower `maxItems`
reduces the returned lines after acquisition.

`observeRetained082(tabId, options)` is the typed developer route to the existing
ARIA/DOM observation with explicit retention of its full acquired representation.
Normal compact output remains available. Ordinary `observe` also accepts
`retainOriginal:true`; the CLI uses `observe TAB --artifact PATH` for durable retention. `--retain-original` requires that explicit path when invoked from the CLI.
The default remains no retention. Full acquisition cost is unchanged.

Both sources require a unique selector by default. To choose the first of
multiple matches, use `selection:"first"` or CLI `--selection first`.
Use CSS for DOM and Playwright locator syntax for ARIA. An absent target is
reported immediately unless you request `selectorWaitMs` or
`--selector-wait-ms` in the range 0–10,000 ms. Selection ambiguity is reported
separately. Counts are point-in-time observations.

`OBSERVATION_READ_TIMEOUT` means the provider ran out of time while the
selector still matched on the same document. The diagnostic gives the phase
(`source-preflight` or `aria-snapshot`), its limit in milliseconds and the
match count at recheck. Read the same target after rendering settles, or
select a smaller region. A page may replace an element while preserving its
selector and match count.

The compact response includes `retainedOriginal`: handle, bytes/hash, expiry and
availability. `readObservation082({handle,action})` is a global client operation:
no active tab is needed to read this immutable, already acquired value. Actions:
`metadata` (default), `read` (bounded JSON-text chunks), `query` (existing retained
JSON query contract), `export` (fresh explicit output), `release`, and `full`
(`acknowledgeCost:true`, HIGH OUTPUT). No action recollects or replays browser work.
Source time/document/content hashes remain those of the acquired observation.
They do not claim the live page is still identical.
ARIA and DOM snapshots include `contentTrust` for the acquired representation
before item projection. Compact, full and retained views carry the same
bounded assessment and its scope.

Ownership is this BrowserAccess instance/MCP session. Storage uses the existing
result-delivery engine: process-local, ten-minute expiry checked on access, standard
16 MiB/item and 32 MiB pool. `retention` accepts its existing explicit larger-budget
policy with cost acknowledgement. Expiry/release/restart loses the handle; use an
explicit artifact for durable evidence. A budget refusal is returned as unavailable
retention, never as a promise that a compact prefix is the full source.

For a diff from that original, use `{mode:"diff", previousHandle:handle}`
with the same claimed tab, source, selector and selection policy. The handle
avoids retransmitting the original snapshot through the request budget.
Use either `previousHandle` or the explicit `previous` object. CLI sessions use
the durable artifact with `--previous PATH`. If a call requests both local
artifact output and process-local retention and the artifact write fails,
retention created by that call is released.

Retaining adds serialization/memory overhead and may keep sensitive page content.
Choose it when likely useful. Query only relevant portions, or read/export the full
original deliberately. Existing selected `readPage`, `readSections`, semantic
candidate and node/reference routes remain useful for task-focused acquisition;
there is no automatic guess of relevance or replacement control.

<a name="evidence"></a>
<!-- guide: EVIDENCE059 -->

# Local browser evidence assessment 059

`assessBrowserEvidence` is a local library export from `tools/evidence059.mjs`, CLI `parity assessBrowserEvidence --request-file JSON`, and MCP `devaiaye_artifact`. It accepts `{mode,evidence,maxItems}`. `maxItems` defaults to 50, maximum 100. Inputs are caller claims, not browser/server attestations. No network requests or page operations occur.

- `fidelity`: `evidence={identity:{source,record,field,unit,locale,time},normalization:'none'|'NFC'|'NFKC'|'line-endings',representations:[{representation,mime,payload}]}`. Identity fields are optional bounded strings shared by the caller across all representations; they do not independently verify pairing. Payload is well-formed Unicode encoded as UTF-8, max 65536 bytes each; isolated surrogate code units are rejected. Raw and normalized byte lengths, UTF-16 lengths and SHA-256 are returned, never payload. Raw values are preserved in comparison; normalization is explicit, default none. Missing or differing units/locales and semantic equivalence need independent investigation; no majority vote or truth inference. Hashes can reveal membership of guessed text.
- `freshness`: `{observedAt,referenceAt,maxAgeMs?,observedVersion?,currentVersion?,cache?,bfcache?}`; timestamps canonical UTC with milliseconds. Age and caller-selected thresholds/version comparisons describe observations; cache or BFCache is not inherently stale and wall-clock age is not server truth.
- `outcome`: `{entity,operation,command?,ui?,application?,server?}`; each layer is `{entity,operation,state}` and is reported as bound only when both identifiers match. A supplied server layer is still a caller claim, not independently verified. Pending and rollback can be represented as states without declaring success or invoking an action.
- `pagination`: `{pages:[{cursor?,ids,indices?}],declaredTotal?}`. Returns unique/duplicate IDs and repeated cursors by hash, observed index gaps and declared total separately. Duplicate and repeated-cursor counts and truncation flags accompany capped lists. Up to 100 IDs and indices per page. Counts, terminal cursors and agreement with declared total do not establish completeness.
- `progress`: `{samples:[{tickMs,units,resource?}],stallMs?}`. Samples must have increasing ticks in one caller-selected monotonic domain and nondecreasing units. A stalled interval is bounded by supplied samples and threshold, not proof of attack or permanent stall; slow machines may progress slowly.
- `risks`: `{items:[{kind:'url'|'excerpt'|'link',text,method?,prefetch?,base?}]}`. Static indicators and UTF-16 offsets are hints only; each excerpt has at most 20 returned indicators and an explicit truncation flag, no excerpts, URL text, requests or execution. Relative links can use an explicit HTTP(S) base; action-like URL tokens are lexical hints, including in benign paths. No keyword proves an attack; GET or prefetch can have side effects and cannot be certified read-only here.

The runtime validates mode-specific fields and cross-field constraints. General JSON schema is intentionally supplemented by runtime checks. All arrays and strings are bounded; use separate batches when necessary, with coverage kept explicit. Zero observations or absent context remain unknown.
