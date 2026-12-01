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
