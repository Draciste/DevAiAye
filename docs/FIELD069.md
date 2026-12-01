# Fieldwork: existing primitives, joined evidence and full diagnostics

Current refinements (0.4.29), including text forms and same-document cleanup: [docs/PEER070.md](PEER070.md). The original 0.4.28 scope below remains versioned evidence.

DevAiAye 0.4.28 integrates the AnArcheolog fieldwork feedback dated 2026-11-15.
The report describes operational gaps and proposals, not nine newly reproduced
product defects. Original family/account receipts stay in the owner's local
project. Qualification: AUDIT069_VERIFICATION.json.

## Discovery before another wrapper

`catalog --recipe NAME` / `devaiaye_catalog({recipe:NAME})` returns a small optional
task route with exact method IDs, invocation surfaces and boundaries. Recipes:
download-file, observed-data, full-artifact, coverage-routes, image-variants,
resume-work. The default index lists these IDs; schemas stay lazy. Exact, filtered,
paged and full catalogue routes remain. A recipe neither executes nor mandates its
steps. For a recurring helper need, consider the nearest existing contract first;
use it, adapt it, or keep custom code where that is simpler and adequate.

The peer's subsequent self-check reports actual use of observeResponses,
readResponses, exportObservedResponse and prepareDownload. Library-only access was
not a demonstrated blocker for that particular caller. It also reports custom
replacements for small image/coverage helpers without a recorded contract
comparison. GUID-based helpers genuinely did not cover the unobserved export.
These distinctions supersede attributing all past choices to catalogue friction;
internal model attention or motives cannot be reconstructed from this inventory.

## Existing functions now available through typed dev/CLI/MCP

observeResponses is tab-first; readResponses, closeResponses and
exportObservedResponse take the original handle. prepareDownload is tab-first;
downloadStatus, waitDownload and closeDownload take the original Page handle.
The latter typed operations return an updated `handle`: persist it for the next
JSON request, because the original library contract mutates progress in memory.
The direct library signatures/provider behavior remain unchanged.

Handle result shapes are deliberately preserved, not interchangeable:
- observeResponses and openNetworkScope return an outer result with `.handle`.
  Response records have separate body handles for exportObservedResponse.
- prepareDownload returns the Page handle directly.
- openNetworkTrace returns the whole trace handle (including `.watch`); retain it.
- prepareFieldDownload069 returns `.downloadHandle` and optional `.popupHandle`.
Exact catalogue details and recipe steps carry these result hints.

Existing network scope/summary/details/close and raw trace open/read/close are also
typed. Request the exact schema, then use the normal browser wrapper:

```json
{
  "session":"OWN_SESSION", "action":"dev", "tabId":123,
  "request":{"method":"readResponses", "handle":{}, "options":{"limit":100}}
}
```

Replace `{}` with the actual returned original handle, never an invented handle.
Handle operations require the selected claimed target. Schema validation precedes
these promoted calls; it does not enlarge browser permissions or establish live
provider support. Existing typed artifact verification and media reconciliation
remain available under their original GUID requirements.

## DF-01 decision: preserve complete available diagnostic originals

The user explicitly declined mandatory network redaction/filtering before capture
or storage. Full/raw diagnostic routes remain available, with original supplied
fields preserved. Summary/projection/redacted derivatives are optional, labelled
views and do not replace the selected original. No forced field sanitizer was
added to raw trace, stored templates or response artifacts.

openNetworkTrace with acknowledgeCost:true, includePayloads:true and
allNetworkEvents:true selects every Network.* event actually forwarded by the
provider, including future event types. Explicit maxEventNodes/maxEventDepth pass
through to the existing watch (up to 500,000/128) and actual eventBounds are exposed.
Read through readNetworkTrace or use original supported raw/library routes.
Headers, URLs and payloads may contain credentials/private data: keep chosen local
artifacts within authorized scope; no automatic external publication/transfer.

"Full" still means the selected provider's available data. Browser permissions,
forwarding, omitted history, capture byte/node/time bounds and dropped/rejected
events limit coverage. Missing data cannot be reconstructed by a later full view.
Event strings and property names must consist of Unicode scalar values. An
isolated UTF-16 surrogate rejects that event and increments both `rejected` and
`dropped`. Later valid events keep their original sequence numbers and values
in compact and full reads. Reads also count and discard such events retained
by an already-open watch from an older version.
Default origin summaries and short error redaction retain their existing meanings;
they are not a substitute for deliberately selected full diagnostic originals.

## DF-02/08/09: download, related targets, file and context

prepareFieldDownload069 prepares the source Page observer and optional opener
watch before the selected action. activateFieldDownload069 performs one explicit
routine click with a unique operation ID, then reports action, browserObservation,
relatedTargets, artifact, attribution and needsReconciliation separately. It never
repeats a click because an event is missing. Keep the returned updated downloadHandle.

inspectFieldDownload069 can inspect that observation, selected related owned tab
IDs and an explicit absolute local artifact **without any GUID**. File validation
does not require a surviving observer; a lost/expired handle and a valid local
file can coexist. Hash mismatch is explicit. It does not scan Downloads, find a
file by name, claim arbitrary tabs, start a download or infer causal attribution.
Popup association uses observed opener/time metadata, not proof the action caused
that tab or download. Short-lived/unclaimed new targets may remain unobserved.
The provider still supplies no universal browser-wide download history/final path.

diagnoseFieldAction069 obtains selected source/focus/preflight/syntax context on
demand, sequentially through the existing single-flight session. It does not steal
focus or force a click. Activate an owned tab only deliberately when useful;
context samples do not retrospectively establish the cause or no-dispatch state.

Lifecycle fields separate observer expiry/availability and local artifact state.
For a local JSON or XML candidate the compact download inspection carries
`jsonSyntax` or `xmlSyntax`. `xmlSyntax.state` can be `valid`, `invalid`, or
`unverified`. The check covers up to 2,000,000 local bytes of UTF-8 XML 1.0
within structure limits. Markup separators use XML whitespace (space, tab, CR
and LF). Unsupported encodings, XML versions and DTDs have their own unverified
reasons. The receipt exposes `scope: "xml-1.0-syntax-without-dtd"`. XML Namespaces
and schema checks have explicit `namespaces: "unverified"` and `schema: "unverified"`
fields. `mediaSubtype.state` records coverage for the specialized `+xml` media subtype.
The resume-work recipe links existing recoverySummary, queue/checkpoint inspection
and these selected checks. A missing handle is not proof of failed execution.
Preserve successful files/entities/sections and original context; reconcile unknown
effects before deciding on another acquisition. No background monitor/new scheduler
or second checkpoint store is added. Release original owned observers and tabs.

## DF-03: immutable observed request and a separate chosen acquisition

freezeObservedRead069 selects one exact retained Network.requestWillBeSent sequence
from a supplied current trace. It binds the current main frame, loader, document,
session/connection and event freshness, then writes a fresh sensitive local template
with SHA-256. The complete selected supplied event and request fields are retained;
the small return describes shape/source, not raw authentication values. Other
dropped trace events do not invalidate an intact selected event; missing overall
coverage stays explicit. No capture of future headers/bodies is silently enabled.

The template does not auto-learn from its own later request. A digest checks the
selected bytes, not authenticated provenance against an actor replacing file+hash.
Template age defaults to five minutes; the current main-document route supports
GET/HEAD and a complete JSON-object POST, not every body/child-frame/provider form.
Unsupported cases retain the existing full/raw methods. File creation mode does
not prove private Windows ACLs; choose an appropriate local destination.

executeObservedRead069 requires the template path+hash, unique operation ID, fresh
output, patches, acknowledgeNetworkRequest:true and confirmReadSemantics:true.
These are deliberate AI call options within existing authorization, not extra
human approval prompts or proof supplied by the website. Read semantics cannot be
inferred from HTTP verb or GraphQL operation name. Only explicit allowlisted
existing query parameters or /variables/... scalar locations may change.

One explicit same-origin fetch invocation runs through the existing effect journal.
Internal service-worker/browser activity is not counted as exactly one wire request.
Redirects, automatic retry, signature generation and guessed-ID crawling are absent.
Current browser credentials are used; browser-forbidden manual headers are omitted
only from replay, named in the receipt and preserved in the original diagnostics.
Same document/session does not prove unchanged cookies, account or permissions;
stale CSRF/query shapes need a fresh normal authorized UI observation, not a hidden
template rewrite. Sensitive code uses the official temporary-file CLI input even
when short, rather than placing the payload in process arguments.

The complete acquired response is a new artifact. HTTP result, JSON/GraphQL errors,
data/identity/section/mask assessments, continuity and serverEffect are separate.
serverEffect remains unknown; command completion does not establish business
effects or server truth. Incomplete body/timeout/export failure does not authorize
replay and keeps available operation/response evidence. Standard response budget
is 1 MiB; selected larger acquisition up to 64 MiB requires acknowledgeCost:true
above 4 MiB and reports HIGH OVERHEAD. Buffers/base64/transport can hold multiple
copies. Existing raw response export remains the no-new-request alternative.

## DF-04/05/06/07: durable local data and concise evidence

These offline methods reuse local validation/query primitives; no new browser/HTTP
acquisition or URL guessing occurs. Files can be network-backed by host configuration.
Originals remain unchanged; a small response is not proof of cheap acquisition.

- inspectFieldArtifact069: explicit JSON path, byte hash, shape, selected query and
  caller sourceCoverage. Shape and query share one validated JSON tree. UTF-8 BOM
  is accepted without changing the original hash/bytes. Default read 16 MiB,
  explicit up to 128 MiB with a cost warning above 32 MiB. Process-local retained
  handles and durable files are distinct; restart uses the same existing file.
- assessFieldCoverage069: separate namespace/type/section, typed native keys,
  duplicates, expected/missing/unexpected identities, declaration counts,
  continuation and known gaps. Equal counts never establish completeness;
  complete remains unknown. Domain interpretation belongs to the caller/adapter.
- summarizeFieldRoutes069: object→representation→route→outcome with context/time
  and evidence. An inaccessible list is not a verdict about available detail pages
  or the entire website. Suggestions are optional; no exhaustive crawl is implied.
- summarizeFieldImages069: explicit native object/variant/source relationships
  joined to streamed local hash/signature and optional PNG/JPEG header dimensions.
  HTML, 1×1 and caller dimension failures are review signals, not proven causes.
  Metadata is not full decode, originality or visual quality. Equal hashes group
  bytes while preserving all relationships, captions and supplied provenance.
  Opt into `pixelSample:true` to decode a bounded PNG/JPEG and compare variation
  in at most 16 × 16 resampled pixels. This incurs extra decoding work.
  A uniform sample may be legitimate and variation does not identify a
  document, map layer or original. Sampling is bounded to 16 million input
  pixels per variant and 32 million total across the call.
  Default 64 MiB/file and 512 MiB byte-work; explicit up to 1 GiB/4 GiB with warnings.
  Per-row budget failures and pending indices allow a later selected continuation;
  never mark the skipped image verified. No duplicate whole-file hash merely to
  feed metadata; ordinary before/after stats cannot defeat hostile filesystem races.

## Qualification

Use AUDIT069_VERIFICATION.json (local archive material) for actual synthetic/SDK/Chrome scope and limits.
Presence in the catalogue is not runtime proof. Prior MyHeritage counts, photos,
948 artifact checks and 576 native calls are attributed peer field evidence, not
new product tests or billed token measurements. The peer files remain read-only.
No new dependency, browser permission, user-profile change or publication is implied.
New MCP processes load changed code; do not disrupt unrelated running sessions.
## Pixel samples and file budgets

`summarizeFieldImages069` reports pending file budget indices separately
from `budget.pixelSampling.unavailable`. For an exhausted aggregate pixel
budget, sample fewer variants per request. A single oversized image needs
a crop or smaller copy. Metadata stays available when only sampling was
skipped. A missing codec or invalid image is reported with its own reason.

`pixelSample:true` adds `dominantColourShare` to the reduced sample.
For more detail, also request `pixelRegions:true` to report nonempty
quadrants of that same sample. These values can help compare a nearly uniform
placeholder and a populated panel. Verify the panel's identity and expected
content separately.
