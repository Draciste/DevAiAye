# Peer audit repairs and complete-result routes

DevAiAye 0.4.27 incorporates the independent AnArcheolog 0.4.26 audit. The original
peer evidence remains read-only and local; signed-in receipts are not automatically
copied into a distributable package. Historical qualification: AUDIT068_VERIFICATION.json.

## Confirmed repairs

- **DA26-01:** a completed nonzero CLI exit may contain a valid bounded JSON
  `{isError:true,error:"..."}`. Preserve the recognized short redacted explanation
  while retaining unknown effects. Deadline, UTF-8, structural and byte failures
  take precedence. Success-shaped output with nonzero exit is still a failure.
  Do not infer cancellation, rollback or permission to replay from an error string.
  Redaction removes selected known credential forms, not every possible private fact.
- **DA26-02:** Lighthouse comparison retains requested, displayed and document
  targets separately. Unknown/different relevant destinations prevent statistics
  and budget verdicts. Navigation requires a known requested and displayed target;
  snapshot/timespan require the displayed target. Legacy/optional document fields
  are checked when supplied. A selected flow step does not qualify the whole flow.
  History API display changes need not equal the document's URL, but corresponding
  identities must agree across compared runs. Equal URLs do not prove equal content.
- Capability-cache and MCP versions now derive from package.json; stale capability
  caches are rejected by version/revision instead of reporting the old 0.4.22 label.

## Selected SPA object: waitAndRead068

Discover `browser.waitAndRead068`, then its schema. This read-only composite uses
the existing target/CLI route, retaining the actual ElementHandle for a unique
selector match. It checks the selected predicate before reading and verifies the
retained element is still connected and still the unique locator match afterward.
Session, connection, lease and sampled URL/document continuity are checked.

The internally acquired URL and document must match that same source. A
conflict withholds the read and reports the identities used for comparison.
The selected read, retained-handle verification, transport return and final
source check carry elapsed monotonic timing. By default, a match verified after
`timeoutMs` returns a timeout and withholds the body. Set
`requireWithinCallBudget:false` to retain a coherent late result from admitted
work. It carries `timing.disposition:'verified-after-deadline'`. The deadline
is cooperative. The target execution and host clocks use independent origins.

```json
{
  "selector": "article[data-post-id='42']",
  "attribute": {"name":"data-state", "value":"ready"},
  "timeoutMs": 10000,
  "pollMs": 200,
  "maxChars": 16000,
  "collectControls": true
}
```

Select a meaningful object/record attribute when available; URL stability alone is
not hydration readiness. Optional `text` is exact concatenated DOM text, with a
separate conservative visible-text test. It is not a substring/title search over
an arbitrary article; hidden descendants and block boundaries can prevent a match.
Selector-only use remains available, with its weaker caller-chosen meaning.

Statuses: `matched`, `partial` (read traversal truncated), `incomplete`, `ambiguous`,
`timeout`, `source-changed`, `unknown`. Changed/ambiguous sources stop; uncertain
transport results include safe failure metadata. `matched` is a sampled predicate
match, not server truth or a post-action transition. Existing raw/read workflows
remain available for other predicates or larger acquisition.

Read bounds follow readPage: maxNodes up to 100,000, maxChars up to 100,000,
maxItems up to 1,000; timeout up to 30 seconds. Main document only; locator CSS can
pierce open shadow roots but fieldRuntime does not traverse them or child frames.
Time limits are cooperative. Page APIs/native calls may fail before observation.

## Read-only popup probe

`probePopupOptions` takes a unique control `selector`. A custom popup is associated
only through a single unambiguous aria-controls ID or explicit `rootSelector`.
For roleless markup, specify `optionSelector`, such as `li`; that is a caller
assertion about semantics, not automatic recognition of actual choices.

```json
{
  "selector":"#page-size",
  "rootSelector":"#page-size-menu",
  "optionSelector":"li",
  "waitMs":1000,
  "limit":100
}
```

The probe distinguishes native select, custom descendant/external root,
closed/loading/unobserved/observed/no-matching-options. Native `empty` means a
zero-length native options collection; a custom no-match is not a server inventory
claim. It does not open the menu, click, choose an option or invent missing values.
waitMs 0..5,000 is opt-in; the actual control must remain the same object.

Native results preserve semanticOptions continuation cursors. Custom results allow
offset paging with coverage.nextOffset (up to offset 10,000). Each page is a **new
live DOM sample**, not a frozen cursor: changing/virtualized lists can duplicate or
omit records. Check gaps and source/version witnesses for the task; a zero-row
truncated scan needs a larger scan or narrower root, not a non-progressing loop.
Default limit 25 and scanLimit 2,000; ordinary limits up to 100/10,000. Explicit
larger reads allow limit 1,000 and scanLimit 100,000 with acknowledgeCost:true and
**HIGH OVERHEAD** in the result. This acknowledgment is an AI-selected call option,
not an additional human approval requirement. Child frames, shadow DOM, aria-owns,
occluded controls and unseen server choices remain outside this selected route.

## Application phases, coordinates and time

applicationState/waitApplicationState now report `phaseAvailability` independently
of current values. Explicit predicates are conditional observation paths; missing
values may appear later. Unsupported phases without an applicable predicate return
`wait.outcome=phase-unavailable` after one sample instead of consuming the entire
wait. Existing available predicates still wait for their state/event normally.
MapLibre loaded/tiles/style state is not pixel-render verification; OpenLayers
rendercomplete requires version-bound event/invalidation coverage. `observed`
alone never means ready; inspect wait.matched and the chosen phase.

`viewSemantics` labels degrees/radians/viewport ratios and leaves OpenLayers center
CRS/units unknown rather than assuming geography. Timing identifies the frame wall
clock and sampled, non-atomic observation. No automatic coordinate/time conversion.

## Acquisition versus delivery limits

1. **Acquisition:** maxChars/nodes/items/scan/time can prevent data from being
   collected at all. Check each coverage object, gaps and partial state. Later
   increasing a delivery budget cannot recover omitted, expired or unobserved data.
   Use a narrower source, supported continuation, a larger explicit acquisition,
   or existing streamed/source-artifact routes as appropriate.
2. **Representation:** unsafe hooks, cycles and malformed data remain rejected;
   a larger byte budget does not make them inert. The delivery node budget now
   matches the existing 1,000,000-node acquisition/CLI ceiling instead of rejecting
   a valid result merely for crossing 200,000 nodes. Depth and transport limits
   still apply independently.
3. **Delivery/retention:** MCP inline replies stay small (256 KiB). Larger results
   use immutable process-local handles, chunk reads, bounded queries and complete
   explicit-file export. Defaults remain 16 MiB/item, 32 MiB pool. An optional
   top-level `delivery` argument on MCP tools selects larger budgets before dispatch:

```json
{
  "delivery": {
    "maxItemBytes": 50331648,
    "maxTotalBytes": 100663296,
    "acknowledgeCost": true
  }
}
```

These optional MCP policy ceilings are 96 MiB/item and 128 MiB/pool; existing
explicit library constructor budgets remain supported. Policy is validated before
operation dispatch and removed from implementation arguments, then checked again
at delivery. The pool is shared, without automatic live-handle eviction. Larger
budgets report **HIGH OVERHEAD**; UTF-16 strings, serialization, client copies and
queries can cost substantially more memory than their JSON byte count. Raising
this policy does not raise browser/transport/acquisition limits.

Retained `inspect` uses a shape captured at retention, avoiding a full parse merely
to list top-level keys. `select` still parses the retained JSON and warns for larger
results; use chunk read/export to avoid that object-tree parse. Handles expire after
ten minutes, release or MCP process exit. Existing CLI `--output` writes a fresh
complete bounded artifact (128 MiB/1M nodes); stdout has a separate configurable
`--max-output-bytes` budget. An artifact is complete only for the result acquired.

If retention fails, exact bounded recovery metadata remains, with the selected
limits and no replay instruction. There is no automatic disk spill, recollection
or rerun. For an uncertain effect reconcile its receipt; changing a budget is not
permission to repeat that action. Delivery receipts preserve bounded workflow
step codes, read context recovery, limit measurements and distinct action
dispatch and verification states when available. Should
the receipt itself run out of room, failure and uncertain-effect steps are
selected first and the remaining entries retain their original order. Check
`stepsTruncated` and, when present, `omittedProblemSteps`. Full browser dumps or automatic grouping are not
substitutes for meaningful scope: unnamed controls can be legitimate. Grouping is
deferred here rather than silently removing controls/comments or inventing stable
membership over a partial acquisition. Raw individual controls remain available.

## Qualification and sources

AUDIT068_VERIFICATION.json (local archive material) distinguishes synthetic, actual SDK/MCP subprocess,
owned local Chrome and any live extension-route checks. The original peer's ten
site tests are historical attributed evidence, not fresh qualification of these
changes. No account/profile permissions, dependencies or automatic retries added.
Long-running MCP processes need deliberate recreation to load changed source.

Primary context: [Playwright ElementHandle](https://playwright.dev/docs/api/class-elementhandle),
[MapLibre Map API](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/),
[OpenLayers View](https://openlayers.org/en/latest/apidoc/module-ol_View-View.html),
[Lighthouse result fields](https://github.com/GoogleChrome/lighthouse/blob/main/types/lhr/lhr.d.ts).
Research/implementation notes: research/peer068-20261114/{SOURCE,CONTROLS,LIGHTHOUSE,LIMITS,POLICY_REVIEW}.md.
