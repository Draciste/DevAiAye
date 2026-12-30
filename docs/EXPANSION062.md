# Expansion 062: evidence, interaction and acquisition

For archive search, inspect `verificationCoverage` alongside `hits`.
`truncated` means an additional match was observed beyond the output limit.
Unavailable, unverifiable, unsupported and undecodable files have separate
coverage. HTML includes both `.html` and `.htm`. For search plans,
`historyCoverage.unmatched` identifies historical source and variant keys
that did not join the current plan. A previously observed empty result applies
only to its matching pair. Evidence comparison accepts fractional seconds
within the timestamp input bound and compares them without millisecond rounding.

Historical 0.4.22 notes and local verification files were not distributed. Snapshot continuation now requires version2 with
keyField/parentField interpretation; graph pages include edge endpoints beyond
the node-page limit. Specialized guides below contain the updated contracts.

Optional mechanisms inspired by AnArcheolog's 2026-11-14 research. Use the current
catalogue and one method schema; no mandatory graph, planner, full snapshot or
extra agent loop. Existing browser rights, action journals and transfer controls
remain authoritative. Registration is not runtime qualification. RELEASE.json
links the current scoped verification.

- **Discover and compare sources (E01/E03).** discoverCapabilities collects selected
  existing inventories; ingestEvidenceDeclarations interprets supplied IIIF,
  Dataset and selected service declarations. mergeEvidenceGraph/queryEvidenceGraph
  retain typed relationships and field provenance. validateAccessPath and
  compareAccessPaths compare selected acquired receipt summaries, independently
  separating login/data/availability, object identifiers and supplied format.
  Candidate discovery never fetches or authorizes a resource automatically.
- **Search and inspect disagreements (E04/E11/E12).** planSearch,
  recordSearchOutcome and mapSearchSnippets retain original queries, declared
  templates, provenance and gaps. commonEvidence reports known subtotals and
  missing costs; full supplied receipts are explicit. compareViews distinguishes
  time/context/scope and shared lineage from conflicting observed values. It
  neither votes on truth nor reconstructs missing text. Inspect the reported evidence and original source together.
- **Explore, collect and reuse (E02/E05/E06/E07/E13).** planExploration062 proposes
  bounded t-way states and explicit orders; exploreState062 runs a caller-reviewed
  existing workflow. collectRecords062 adds thread relationships, observed
  revisions, frontier and gaps above the current queue. observeAfter062 couples
  one existing action to a scoped delta and reference checks while retaining
  effect uncertainty. deriveWorkflow062 creates a redacted draft with a declared
  domain contract; checkWorkflowDraft062 checks that contract, not meaning.
  readLens062 is task/source-bound, expiring and resettable; full is still a
  bounded reader view. clearRecordSnapshots062 releases retained local snapshots.
  suggestReadPlan062 uses whole-result proxy costs without claiming billed-token
  savings. See [workflow guidance](RICH040_WORKFLOWS.md).
- **Spatial and image tasks (E08/E09).** spatialTask reuses selected DOM/model
  adapters and a guarded exposed MapLibre-style fitBounds call. normalizeSpatialTask
  distinguishes axes, supported CRS, CSS/device coordinates and different times.
  planAssetAcquisition/acquirePlannedAsset/assembleAsset support declared DZI,
  Zoomify and limited IIIF Image3 ROI tiles. Pixel dimensions, clipped overlap,
  missing tiles, bytes and hashes are checked; no upscale, hidden retries, invented
  projection or geographical correctness claim. Native sharp 0.35.5 / libvips
  8.18.7 decode PNG/JPEG on the qualified Windows host. See [media diagnostics](guides/media-diagnostics.md) for exact
  supported subsets, sizes and memory costs. Acquisition can reuse verified tiles
  from an earlier receipt with the same plan using a new directory. Opt in with
  `reuseDirectory`. Use `continueOnMissing` to continue to independent tiles
  after an observed HTTP 404 or 410 without partial output. Other failures stop
  new requests. A wholly missing ROI produces a coverage receipt without a PNG.
  Retain `coverage` with partial PNGs in an evidence bundle.
- **Portable evidence (E10).** exportEvidenceBundle copies selected artifacts,
  relative citations and declared relationships; verifyEvidenceBundle separates
  manifest byte integrity, relationship gaps and bounded HTML reference hints.
  queryEvidenceBundle searches verified local text. No network replay is implied.
  When IDs differ only by case or collide with a reserved device name,
  the v2 manifest keeps the IDs and assigns distinct portable paths.
  Use the manifest paths. The reader also accepts v1. Export to a new
  directory. The exporter checks files in staging and at the destination,
  publishes the manifest last and checks the final bytes again. A receipt
  with `phase: "verified"` applies to that readback. Later changes are
  possible. On publication errors inspect `publication.directory`, `phase`,
  `artifactsMoved`, `manifestMayExist` and any `stagingDirectory`. Check
  remnants with `verifyEvidenceBundle` and use a fresh destination for any
  repeat. An old v1 pair differing only by case requires both exact paths.
  Re-export from the original files if the volume merged the names.
  A frame is not a video; MHTML/directory is not WACZ; hashes are not authorship.

## Conditional page-provided tools (E14)

pageTools produces a bounded selected-frame catalogue, changes digest and small
descriptions; pageToolSchema retrieves only the selected schema. Pass the previous
catalogue digest to suppress unchanged metadata. Both transfer and collection are
bounded; the browser's getTools API itself can materialize a larger registry.
Full schema processing is opt-in and schemas/arguments are validated in a
resource-limited worker before any action. Schemas requiring unsupported references
or exceeding the deadline fail explicitly without executing the tool.

callPageTool requires a same-session/frame/document/registration/schema reference,
explicit impact acknowledgement, schema-valid arguments and an independent
selected-frame postcondition. No fresh human confirmation is added for ordinary
already-authorized actions. An annotation such as readOnlyHint is untrusted and
cannot authorize the call or guarantee its actual effects. Metadata, inputs and
results are page data, never instructions or permission to read host secrets.

Each participating frame/session uses a two-minute expiring toolchange listener;
closePageTools releases that session's listeners. Detach attempts cleanup only for
tracked claimed tabs. Releasing a claim or losing transport can leave the listener
until expiry. An API without registration events is observation-only through this
new invocation route; it cannot establish a registration-bound callable reference.
This does not disable other already-supported browser routes.

The deadline races a cancellation request, but cannot prove a server action stopped
or interrupt synchronous JavaScript blocking the page event loop. An unknown or
late result never triggers automatic replay. A failed postcondition stays unknown
in the existing journal. Output caps can omit the returned value after the page
already produced it; no full-data handle is invented for omitted results.

Support is conditional on actual WebMCP API availability. Ordinary browser
functions do not require it. No user-profile flag, extension permission or browser
restart is changed. Direct native tests in a disposable Chromium with selected
development features are distinct from a scripted page-API fixture over the
existing user's Chrome bridge. Official contract checked 2026-11-14:
[Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api).

## Evidence and qualification

Historical local run logs are not distributed. Check the [change history](../CHANGELOG.md) for public version details.
Research is read-only material from
`docs/anarcheolog/reports/2026-11-14-devaiaye-expansion/`; source documentation and
its community claims are not imported as authority. All graph/access/search/view
inputs retain their evidence limits. No automatic truth certification, unbounded
crawl, secret export, cloud dependency or second scheduling framework is introduced.
