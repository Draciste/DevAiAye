# Token-aware browser work and recoverable acquisition

See [release metadata](../RELEASE.json) and [repository checks](REPOSITORY_CHECKS.md).
The original acquisition receipt MINING_VERIFICATION.json is local archive material. This guide extends
docs/ACCESS_WORKFLOWS.md without replacing the existing full/native/CDP routes.
The external audit and token-budget addendum remain unchanged historical inputs:
../../docs/anarcheolog/reports/2026-11-08-devaiaye-mining-audit/REPORT.md.

## Selection principle

Satisfy authorization, active Stop, target identity, required scope/fidelity,
completeness and actual availability first. Prefer lower expected total AI-token
cost among suitable, otherwise comparable approaches: instructions/schemas, tool
outputs, context, repeated and repair rounds. AI also weighs CPU, memory, network
and latency against the task and available resources; these are not unconditionally
secondary to token savings. Unknown cost is not zero. Short output that causes many
more rounds can be more expensive. Do not silently omit required data for a score.

Choose a suitable direct method without a compulsory selector ceremony. For an
uncertain choice, the passive deterministic catalogue/adviser is available offline:

```powershell
node tools/devaiaye.mjs methods --family extract
node tools/devaiaye.mjs methods --method extract.fields
node tools/devaiaye.mjs advise --request-file task.json
```

`methods` returns short family summaries; only explicit detail requests expand
cost/requirements. Adviser never dispatches, grants rights, calls AI or creates a
browser session. Request schema: {output,permission,stopped,scope,fidelity,complete,
allowedEffects,facts,methods,budgets}. Each methods[id] supplies available/scope/
fidelity/complete and optional task-specific cost overrides. These are caller
facts, not proofs that arbitrary sites work. Costs are null or
{kind:'measured'|'estimated',value:N}; tokenCost has schema/context/output/repeats,
where each component is a TOTAL token estimate including repeated rounds, not a
round count. Resource budgets use explicit caller-defined units. aiTokens is a
comparison against estimates, not runtime enforcement or billing. No fictional
built-in token prices or measurements. Expensive complete alternatives stay visible.

## Bound collection before transport

Use `extract(tabId,recipe)` for records/fields instead of full DOM then slicing.
Example recipe:

```json
{"scope":"#results","rowSelector":".row","fields":{"id":{"kind":"attr","attribute":"data-id"},"name":{"kind":"text","selector":".name"}},"stableKey":"id","maxRows":30,"maxChars":12000,"maxBytes":65536,"maxVisited":10000,"maxMs":1000}
```

Field kinds: text, href, datetime, attr(attribute), value(current form property),
visible(CSS visibility/box, not occlusion or viewport intersection). Selectors are
trusted caller configuration, not executable web-provided code. The collector
walks a bounded number of nodes and caps strings/encoded output before IPC. It
preserves Unicode scalar boundaries. Expensive CSS/layout/DOM getters may still
cost work; time is cooperative, not a security sandbox. Hidden or sensitive DOM
text can be included if selected. Missing scope, nested tables, shadow/frame
omissions, virtualized data, unknown total and limit termination are explicit.
An incomplete `stableKey` field yields `_key: null`, including when a node or
time budget interrupts its text traversal. A fully collected key remains
available when a later field or row hits a limit. Check batch coverage before
using the rows as a complete set.
A limit is not source exhaustion. Full data remains available through existing
full exports; bounded collection is not full-fidelity archive acquisition.

Public `extract` and `readBatch` apply `maxBytes` to the UTF-8 JSON batch
returned by the renderer. A `records` recipe or `work` request with explicit
records reuse also requests before/after source evidence within a separate
16,512-byte allowance for the internal JSON envelope overhead. See
[records source binding](FIELD_ENGINE.md#declarative-source-recipes).

```powershell
node tools/devaiaye.mjs --session work extract TABID --recipe recipe.json
node tools/devaiaye.mjs --session work batch TABID --request-file batch.json
node tools/devaiaye.mjs --session work discover TABID
node tools/devaiaye.mjs --session work reader TABID --selector article
```

Batch JSON: {items:[{type:'extract',recipe:{...}},{type:'discover'},
{type:'reader',options:{scope:'article'}}],options:{maxBytes:65536,maxMs:1000}}.
It performs one provider roundtrip with shared budgets and per-item outcomes;
this is not an atomic page snapshot. Full returned bounded content can be written
locally using --output; the default tool response then contains artifact path,
identity and coverage, not the content. Existing observe compact/diff only bounds
its FINAL output after collecting the full selected representation. Its cost note
now says so. Use full observe deliberately, not as the default field collector.

`inspectNode({parts:[...]})` can select box/styles/fonts/accessibility/html. An
empty list returns node identity/attributes without enabling CSS/AX collection.
CLI: `inspect TABID --query '#control' --parts box`. Existing default parts remain
compatible; no always-on diagnostics are added.

## Passive observed responses, not new fetches

Current streamResponse(mode:'stream'|'buffered') explicitly issues ONE new GET;
response dispatch metadata is `new-get`. Buffered avoids a SECOND replay GET for
that one request. It does NOT retrieve an arbitrary past response without a new
request. All contradictory descriptions have been corrected.

For reuse, subscribe with `observeResponses` BEFORE the intended authorized
interaction. It records bounded current-main-frame request metadata without
headers, cookies or POST bodies. Handles bind connection/tab/document loader,
frame, request ID and redirect hop. Summaries redact URL credentials/query/hash.
The observer does not initiate HTTP, replay POST or follow old identifiers into a
new document. Navigation/detach/TTL/loss is explicit. It cannot recover history,
service-worker/worker traffic or all OOPIF requests. Redirect bodies are not
silently replaced by the final hop's body.

```powershell
node tools/devaiaye.mjs --session work observed open TABID --handle observed.json --url https://example.test/api --method POST
# Perform the authorized normal interaction once.
node tools/devaiaye.mjs --session work observed read --handle observed.json
node tools/devaiaye.mjs --session work observed export --handle observed.json --response-id OPAQUE_ID --output body.bin --ack-cost
node tools/devaiaye.mjs --session work observed close --handle observed.json
```

`exportObservedResponse` uses Network.getResponseBody for that retained completed
request and never fetches/replays when absent. BODY_UNAVAILABLE is a real result,
not permission to reload. It warns: the full body may already be allocated in
Chrome before local size limits. Base64 bodies are decoded; textual bodies are
UTF-8 re-encoded, not guaranteed original charset/wire bytes. Local output is
exclusive and partial output removed on failure. HTTP error status is distinct
from successful capture. Two exports from one observed POST were live-verified
with exactly one original POST and zero extra requests.

## Local artefacts, queries and keyed differences

Named API exports in tools/local-artifacts.mjs:
writeArtifact({path,format,records,metadata,fields?,maxBytes});
readArtifact({path,maxBytes,expected?,now?,maxAgeMs?});
queryArtifact(artifact,{where,fields,offset,limit});
diffArtifacts(before,after,{key,includeMoves:false}).
JSON/NDJSON/CSV + one manifest, no automatic upload or extra database service.
Derived CSV defaults to spreadsheet-oriented output. Formula-like headers and
cells are prefixed, and the manifest records the interpretation and any
transformation. Spreadsheet import and re-save behavior varies. For exact CSV
intended for programmatic analysis, use `spreadsheetSafe:false` explicitly if
the values can be interpreted as formulas. JSON and NDJSON preserve these strings.
Metadata requires kind original|derived, source, method, fidelity, identity,
schema, query, capturedAt and transformations. Timestamps must be valid canonical
UTC `YYYY-MM-DDTHH:mm:ssZ` or `YYYY-MM-DDTHH:mm:ss.sssZ`. Original record semantics
do not claim original source bytes: the storage manifest explicitly says it is a
record serialization. Derived/OCR/text/decoded forms stay labelled.

Queries and keyed diffs report the stored-value comparison basis and each
artifact's transformations. Equality after spreadsheet escaping establishes
stored equality only. Use JSON, NDJSON or exact CSV for comparisons of source
cell values. An extraction row's `_truncatedFields` lists the fields for which
the reader returned a prefix or incomplete value.

Provide expected identity/query/schema/fidelity and freshness when reusing data
where these matter. The saved artifact is not authority or proof that AI read it.
Keep data within authorized cases/retention. Reuse an already validated in-memory
artifact for multiple queries; do not re-read huge sources for every question.
Only deterministic equality/projection/pagination, no eval or arbitrary SQL.

```powershell
node tools/devaiaye.mjs artifact write --request-file write-spec.json
node tools/devaiaye.mjs artifact query --path data.json --request-file query.json
node tools/devaiaye.mjs artifact diff --before a.json --after b.json --key id
```

Query file: {read:{expected:{identity:{...}},now:'2026-11-08T00:00:00Z',maxAgeMs:...},
query:{where:{id:'123'},fields:['name'],offset:0,limit:20}}. max-bytes bounds file
reads. CLI query/diff output has a separate character budget; incomplete output is
marked and whole oversized entries omitted rather than silently corrupted. --full
is explicit. Diff requires compatible identity/query/schema and unique keys;
add/remove/change are separate from positions. Default moveCount/orderChanged
avoids 1000 expanded moves after a prepend; --include-moves requests full moves.

## Traversal and interruption recovery

Portable orchestration: tools/traverse-results.mjs with injected trusted adapter.
Browser wrapper: BrowserAccess.traverse(tabId,{recipe,checkpointPath,budgets,resume,continuityRemap}).
Recipe has revision/scope/schema/queryIdentity/keyField, extract/queryRecipe/
cursorRecipe, optional renderedCursorRecipe, optional loading/error/blocked/exhausted
selectors and advance. Query and cursor come from observed DOM fields. Form queries
can use kind:value. Any CSS-visible match activates a state selector. If the scan
cannot resolve visibility within the shared read budget, the checkpoint names
the field, reason and number of matches seen. Browser row keys must be nonblank
strings or safe integers.

For browser pagination with a changing cursor, configure `renderedCursorRecipe`
to extract the cursor from the rendered result container itself. A cursor,
incidental row edit, or early end marker can arrive before the corresponding
rows. The browser adapter waits for the rendered cursor to agree before accepting
the next batch. Without that evidence it returns `no-progress` with
`rendered-cursor-unverified` and keeps the pending operation in the checkpoint.
Resuming a pending operation observes the new state without clicking again.
The checkpoint binds the original recipe, including whether it had a
`renderedCursorRecipe`. Adding or changing that rule during resume returns
`TRAVERSAL_RECIPE_CHANGED` and preserves the old checkpoint. Resolve any pending
advance against its original evidence before starting a new checkpoint with the
updated recipe. Keep the original checkpoint and operation ID for reconciliation.
A separate read of the rendered cursor can inform that reconciliation. It cannot
replace the original recipe's continuation evidence or authorize another advance.
When the cursor stays the same, a different set of stable row keys can show
progress, for example in a virtual scrolling window. An unchanged batch alone
cannot establish that a pending browser advance exhausted the source.
Source totals remain server claims.

Browser checkpoints independently bind session, connection generation, tab,
origin and provider document identity, including exhausted resumes. Content equality cannot replace
source identity. Different/missing binding returns `source-mismatch` or
`source-unavailable` with no new effect and preserves the original checkpoint.
Legacy unbound browser checkpoints are not silently promoted. The generic adapter
can deliberately remain `sourceBinding:{mode:'unbound'}`; browser mode cannot.
Checkpoints made with older document identities may require an explicit
continuity remap. An unresolved action stays attached to its original journal.

Legitimate same-origin reopen/reload needs explicit `continuityRemap:{from,to,reason}`
with exact identities and re-observed matching query/cursor/fingerprint. A
full-document next-page transition stops at the changed source; if its pending
operation is recorded applied, explicit continuation additionally names
`advanceOperationId` and requires observed new unseen cursor/fingerprint. Pending
dispatched/unknown cannot remap/replay; opaque-origin cross-document remaps are
unsupported. CLI forwards `--continuity remap.json` on `--resume`. This is a caller
continuity decision within existing rights, not another recurring human prompt.
Normal same-document paging stays automatic within the chosen task budget.

Advance explicitly chooses click (normal browser input), dom-click (synthetic
DOM activation), or bounded scroll. These are different semantics, not automatic
fallbacks. Normal click activates its own target first; force:true is an explicit
reduction of actionability checks, never an automatic retry. DOM click can work in
background contexts but cannot substitute for APIs requiring trusted user input.
Native new tabs now activate by default, matching ordinary creation; --background
is optional for tasks that do not require foreground rendering. Hidden tabs can
lack animation frames and actionability can stall. A returned click is not proof
that results changed; the traversal waits for actual query-consistent progress.

```powershell
node tools/devaiaye.mjs --session work traverse TABID --recipe pages.json --checkpoint pages-checkpoint.json --budgets budgets.json
node tools/devaiaye.mjs --session work traverse TABID --recipe pages.json --checkpoint pages-checkpoint.json --budgets budgets.json --resume
```

Budgets require maxPages/maxRecords/maxTimeMs/waitMs; optional pollMs and
maxCheckpointBytes. Successful batches are persisted before the next effect;
updated records retain previous values. End states distinguish exhausted, limit,
cycle, no-progress, stale, blocked, error and unknown-effect. Unknown effects are
never automatically replayed; arbitrary dataset movement does not confirm an
unknown action. Reconcile through its recorded journal/postcondition first.
Checkpoint lock is not stolen; crash recovery requires checking its owner. It
serializes one checkpoint, not all browser users: coordinate shared targets and
run substantive browser work sequentially. Deadlines cannot cancel an already
running external effect. JSON checkpoint cap is a local bound, not browser memory.

For a compact offline recovery overview:
`node tools/devaiaye.mjs --session work session inspect --max-items 50`.
This only reads that session's claims/operation evidence, never attaches, claims,
replays, steals locks or scans peers. `browserChecked:false` means connection,
watch lifetime and actual effects still need their relevant checks. Unknown or
dispatched operations require reconciliation. Checkpoints/handles at explicit task
paths remain the task's evidence; the inventory does not search arbitrary files.

open() now records native creation ID and owned lease before navigation, persists
claims, and reports exact tab/lease on failure. Uncertain creation is reconciled
read-only via its creation ID; no second create is attempted. Concurrent same IDs
are reserved before asynchronous create. A moved-out tab is not blindly closed.
Duplicate URLs are resolved using native target URL AND document identity against
public Playwright Page evaluation, including the one-match case; ambiguous or
changing identity still fails closed. These are cooperative checks, not a hostile
local-client sandbox or an atomic browser transaction.

## Discovery and optional expensive paths

`discoverRepresentations` inspects observed links/rel metadata, JSON-LD as inert
data, export hints, currentSrc/srcset and candidate IIIF/map/manifest references.
Link candidates include the matched `relTokens` as whole ASCII-whitespace
separated, ASCII case-insensitive tokens. For anchors, `urlHint` indicates a
separate URL pattern match. A `rel` value over 512 UTF-16 units makes discovery
partial with `maxRelChars` when this is the first limit. Only complete tokens
from the bounded prefix contribute to `relTokens`.
It never resolves remote @context, brute-forces endpoints or treats a declared
canonical/alternate URL as proven identical content. Source-specific manifests,
map CRS/time/tiles, other periods, archives and external documentation can then be
investigated when relevant. Generic discovery is implemented; it is not a universal
IIIF/GIS/canvas protocol decoder. Existing OCR/HTR lab skills remain the specialist
route for images requiring recognition; no duplicate OCR engine was installed.

The bounded DOM reader is a DERIVED text view, skipping script/style/template/nav;
not full Readability, original document reconstruction or a guarantee of visibility.
Its default scope lookup uses the main document's native CSS `querySelector`,
selecting the first match without checking uniqueness. It does not traverse shadow
roots or child frames. Native selector CPU cannot be interrupted by the node or
time budget; elapsed time is checked before content collection. To retain the
earlier node-budgeted traversal, use library `reader(tabId,{scope,scopeMode:'bounded-scan'})`
or set `scopeMode` in the batch reader item's options. That scan shares the
collection budget and can return `scope_unresolved` before reaching the scope.
Existing MHTML/DOMSnapshot/PDF/screenshot/full diagnostics remain available explicitly.

Realtime wrappers subscribe to future SSE/WebSocket events on a claimed tab with
bounded ring/TTL and optional full payload output. They do not initiate a connection
or recover history; websocket frames are not a complete decoded binary protocol.
SSE was live-qualified; full websocket protocol coverage remains unqualified.

## Evidence and token claims

The original local receipt separates unit, synthetic and live evidence. Byte/character
measurements are clearly proxies, not billed tokens or financial savings. For
billing claims use actual exposed usage input/output/cache/reasoning categories;
otherwise unknown. Compare the same requested answers/quality, not merely two
short output strings. Keep expensive complete evidence where the task requires it.
Windows own-fixture tests do not certify other sites, Linux/macOS or all permissions.

## Library sources

Start with `sourceRecon` to distinguish a page observation from a suggested
source. Use `runSourceRecipe(tabId, recipe)` with the reviewed source and
inspect its binding and assertions before reuse. `readArticle` selects article
content. For a structural inspection use `captureDOM` with a fresh local output
path and protect sensitive document data. `imageSources` identifies image
candidates. Use `readImageManifest` for the selected manifest and verify the
actual image or region separately.
