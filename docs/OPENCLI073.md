# OpenCLI-inspired mechanisms, independently implemented

Introduced in DevAiAye 0.4.32. The source study and adoption plan from
2026-11-15 are part of the local research archive. No dependency on OpenCLI, new browser,
daemon, extension installation or permission expansion. Existing current runtime
already directly declares pinned Acorn, AJV and sharp. Features remain on demand.
Qualification is scoped in AUDIT073_VERIFICATION.json (local archive material), not implied by registration.

## Discovery and exact retained data

Offline CLI `parity METHOD --request-file JSON`; MCP `devaiaye_artifact`; exact
schemas through `catalog --method local.METHOD` or `schema METHOD`:

- `analyzeEndpoints073({scriptText,baseURL?,observed?,limits?})`: terminable bounded
  Acorn worker. Static call identification/aliases are syntactic heuristics; output
  includes method/qualification, location, unresolved expressions and ambiguous
  associations. No script execution, source fetching or endpoint probing.
- `indexResponseStructure073({value,selection?,continuation?,sourceDigest?,
  traversalDigest?,maxNodes?,maxDepth?,maxBytes?,sourceId?})`: literal paths/types and
  optionally selected original fields for visited rows. Continue using returned
  source and traversal digests. Unvisited/depth-limited data is unknown, not absent.
  Original value stays with the caller or an artifact. Field names can be sensitive.
- `validateOutputContract073({value,contract})`: optional declared row identity,
  fields/types, exact values, relationships, contamination, metadata and coverage
  checks; returns original data. Null/0/false have their own semantics. Passing
  declared rules is not independent server/business truth; an empty contract is
  unknown. No arbitrary flattening, truthiness rule or automatically trusted fixture.

Inspect `evaluated`, `rowsChecked`, `explicitEmpty` and `unknown`. Row rules
without a sample are inconclusive. To assert an empty collection, require
`expectedCount:0` on a present array. For exact values use the same type on
both sides. CLI requests and MCP frames reject decimal literals that would
change value in the JSON number conversion. A number already rounded by the
caller cannot be recovered. Preserve critical identifiers and high precision
decimals as strings end to end or deliver the original JSON file to the CLI.
An invalid MCP frame can terminate the connection. Fix the source data before
reconnecting.

All have inert input validation and explicit source/resource/output boundaries.
Small byte budgets can yield no forward progress for one indivisible entry; choose
a larger budget or narrower scope. Input validation, hashing, worker transfer and
retained selection have their own costs; small output is not always cheap capture.

## Controls, frames, references and visual evidence

Browser library methods and typed `dev TAB_ID --request-file JSON` /
`devaiaye_browser` action `dev`, request `{method,options}`:

- `compoundControls073(tabId,{selector?,maxItems?,scanLimit?,maxValueChars?,maxBytes?})`
  joins existing semantic controls with actual input type, constraints and native
  date/time representation hints. File names/values stay omitted. Browser validity
  is not server acceptance and HTML accept is not file-content validation.
- `frameAccessibility073(tabId,{frameId?,references?,maxNodes?,maxBytes?})` samples
  one selected frame's CDP AX facts and identifies other uninspected frames. Exact
  backend-node association with supplied current `findTargets` references is
  attempted when supported; stale/unavailable/wrong-frame/nonmatching stays explicit.
  A node ID or reference is not a durable business identity. Full AX response may
  allocate in Chrome before local bounds; do not treat this as source-bounded crawl.
- `annotatedCapture073(tabId,{output,selector?,maxItems?,scanLimit?,maxValueChars?,
  maxPixels?,maxBytes?})` writes a fresh PNG with local labels, original semantic
  refs, geometry and source checks. Does not mutate page DOM for annotation. Main
  document only; labels can overlap and frames visible in pixels are not enumerated.
  Source checks before/after mitigate races, not atomic visual identity proof.
  A missing [native image codec](LIGHTHOUSE064.md#official-lighthouse-provider)
  returns `IMAGE_CODEC_UNAVAILABLE` before reading or capturing the tab.
- `targetDiagnostics073(tabId,{selector?,reference?,originalContext?,suggest?,
  maxCandidates?,maxBytes?})` joins preflight, five point-in-time occlusion samples
  and optionally read-only recovery candidates. Similarity is heuristic and may
  misidentify a remounted/virtualized record. Never automatically acts on suggestions.
- `waitForDOMQuiet073(tabId,{selector?,quietMs?,timeoutMs?})` uses a disposable
  scoped MutationObserver and reports quiet/timeout/root-detached/source-changed.
  It measures that interval only; quiet DOM is not application/task completion.

Retain original references and use existing action/postcondition methods when an
action is actually intended. These diagnostics do not silently click, force focus,
replace targets, accept native warnings or retry an unknown effect.

## Readiness, deadlines and execution-result recovery

`readiness073(tabId,{timeoutMs?,cleanupMs?})` composes existing installation/runtime,
connection/claim and selected native capability facts using one monotonic waiting
budget with cleanup reserve. No implicit attach or profile fallback. A deadline
ends waiting; underlying transport may continue. Profile identity is not independently
proven. A matching current connection does not establish a past command's outcome.

The default cleanup reserve is one tenth of the budget rounded down to
milliseconds, capped at 250 ms. Use a smaller explicit `cleanupMs` than
`timeoutMs`. Check the final `claim` after the connection recheck. Losing the
claim, changing its owner or replacing the generation disqualifies reuse even
if the tab ID stays the same. Late returns are distinct from work still in
flight. Reconcile any possible side effect before retrying.

With the Playwright extension Page provider, `claim.idScope` is
`playwright-session`. The provider can verify a Page in this connection
while `capability.state` is `unavailable` for `tabs.get`. No native request
is sent through that relay. `present: null` leaves browser API availability
unknown. Check `claim.owned` separately. A borrowed Page can still match.
Reusing a Page ID after a provider or scope change cannot establish continuity.
If the connection recheck fails, the claim remains unverified. A missing
claim, an unsupported native operation and a lost connection call for
different recovery steps. See [connection scopes](CONNECTION077.md).

Global typed browser methods use `dev --request-file JSON` / action `dev` without
tabId in the wrapper. Always retain the returned executor handle before operation:

1. `initializeExecutor073({})` → `{kind:'executor073',session,connectionDocument,generation}`.
2. `runExecutorOperation073({handle,operationId,operation,timeoutMs?})`.
3. `inspectExecutorOperation073({handle,operationId,timeoutMs?})`.

Execution is journaled in the current extension connection document before the
supported native operation. Same ID/payload joins an in-flight call or returns
its completed result without re-dispatch. Changed payload rejects; eviction keeps
a tombstone. Generation/connection loss refuses dispatch with the old handle.
Supported operations are current claimed-tab `tabs.get` and own created-tab mute
state change (`tabs.update.muted`, boolean muted), subject to ordinary runtime scope.
This is intentionally limited; arbitrary scripts and server writes do not acquire
deduplication merely because this interface exists. Result state and operation
success are separate; inspect `outcome`. No automatic retry is introduced.

The journal is connection-lifetime memory, at most128 result entries and512 IDs
including tombstones; it cannot prove global or durable exactly-once execution.
Save operation ID/handle before dispatch. Lost results after generation loss stay
unknown; opening a new generation does not authorize repeating the old effect.

## Cooperative site leases and durable evidence handoff

- `siteAcquire073({directory,origin,account,waitMs?})` → site lease handle.
- `siteStatus073({directory,origin,account})`; `releaseSite073({handle})`.

An explicit origin/account hash and private directory lock coordinate only clients
choosing the same trusted shared directory. Acquire/release serialize through an
ownership guard; token mismatch cannot release another holder. No TTL theft: a
crashed owner/guard remains an explicit manual-reconciliation case. Bounded waits
and library AbortSignal allow cancellation. No fairness guarantee, nonparticipant
exclusion, automatic parallelism or authorization from acquiring a lock.

Offline `saveEvidenceHandoff073({directory,id,value,source,identity,quality,
capturedAtUTC?,maxBytes?})` stores strict JSON plus source/identity/quality metadata
using private artifact and manifest files created without overwrite. The writer
resolves the explicitly selected parent directory and returns physical paths
for subsequent reads. Use the returned `path` when loading the handoff. Reads
check the digest and metadata for the bytes read at that time. The filename
hash preserves differing ID/source/identity scopes rather than replacing characters.
`quality` contains `kind` observed/derived/estimated/heuristic, `method`, `scope`,
`limits`; estimates/heuristics additionally require `uncertainty`. Source metadata
is caller-supplied, never independently attested by a digest.

`loadEvidenceHandoff073({path,expectedIdentity,expectedSource,nowUTC?,maxAgeMs?,
maxBytes?,includeValue?,query?})` verifies original retained bytes and matching
source/identity/age, rejects future timestamps and returns shape/selected data or
the full original value on request. No browser recollection, upload or auto-cache.
Limits up to96MiB also have node/depth and transport bounds; full data can be costly.

## On-demand conformance checks and discovery

`auditConformance073({includeRegistry?,samples?,sources?})` checks actual registry /
prototype / typed-schema alignment and optional supplied result expectations and
consumed-option observations. Sources get bounded lexical hints for potential
clamps/empty fallbacks/zero sentinels, clearly marked heuristic and possibly wrong.
It does not prove option consumption from registration alone, execute source, edit
files or impose a runtime gate. `matchedSuppliedContracts:null` means no samples.

New compact catalogue recipes: `understand-data`, `understand-control`,
`reconcile-executor`, `shared-site-work`; they link exact methods/schemas and limits,
not mandatory pipelines. Existing full/raw diagnostic and artifact routes remain.

Prefer exact results for requested scope. Justified heuristics/estimates are allowed
with method, inferred parts and material uncertainty disclosed. Never silently
substitute them for verified precision or hide missing coverage. Synthetic/local,
real Chrome and unsupported/unrun platform evidence are recorded separately.

For `auditConformance073` check `checks[].scope` and `evaluatedCount`.
An `options-only` match covers consumption of supplied options. It proves
nothing about returned business values. `no-applicable-expectation` leaves
the sample unverified. Only a positive comparison over the intended fields
can authorize work based on those fields.
