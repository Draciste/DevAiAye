# DevAiAye 0.4.13 — two AnArcheolog live-review passes

Source evidence: workspace `docs/anarcheolog/reports/2026-11-13-devaiaye052-live/`
and `2026-11-13-devaiaye052-social-editors/`. Original reports and receipts remain
unchanged. Their 283 receipts / 502 native calls describe the reviewed 0.4.12
scenarios, not universal site support or measured billed-token savings.
Historical implementation evidence: `AUDIT053_VERIFICATION.json`.

## Guidance, not an obligatory workflow

Consider content fidelity, useful scope, context and expected total cost when
choosing how to read or control a page. These are contextual recommendations,
not an overriding user priority, fixed ordering, mandatory investigation or an
unbreakable performance limit. A direct known control may be best; broader
inspection, a fuller representation or a more expensive route may be justified.
Keep actual permission, identity and action-result boundaries explicit.

For research, comments, replies, citations, captions and links may carry the most
useful evidence. Consider retaining their relationships and provenance instead of
shortening them automatically. Server-side ranking/filtering, source scope and
representation-only suppression are different operations. Record material
omissions; do not imply that a compact view includes everything.

## Integrated findings

- **F052-LIVE-01:** image inputs are buttons in semantic inspection and routine target discovery,
  with their alt/name fallback. Regression
  includes an actual browser input and its independently checked click count.
- **D052-01:** optional `semanticControls({includeContext:true})` returns up to
  three ancestors and counts equal names among returned controls only. Names are
  DOM approximations, possibly truncated, not exact accessible names. Use a
  retained `semanticAction` reference for an exact element instead of arbitrarily
  choosing the first same-name locator. Successful input still needs an app-level
  postcondition when its result matters. Details: `docs/CONTROLS053.md`.
- **D052-02:** `readingSession` is opt-in, library-only representation filtering.
  Explicit protected rows, a live view/revision witness, bounded TTL/rule count,
  bypass, remove/reset and visible suspended states keep it inspectable. DOM is
  untouched. It reduces returned representation, not source acquisition; each
  read uses witness/extract/witness, so it is useful only when that tradeoff helps.
  Arbitrary comments, links/media and unobserved SPA transitions cannot be inferred.
  `docs/READING053.md` explains when the helper is unsuitable and full reading is better.
- **D052-03:** the existing `createVirtualRowCapture` adds `observe({detail:'summary'})`
  and `summary()`: new unique, updated, duplicate, absent-from-latest-DOM and accumulated
  counts. Ordinary calls retain full data and the final read. Stable IDs and query /
  ordering / filter identity come from the caller. Rejected batches do not alter
  committed deltas. No-growth does not establish exhaustion.
- **D052-04:** `map053State` / `map053Action` reuse observed DOM and journalled routine
  actions. Camera direction, scene/position, requested period, actual capture date,
  layers and daylight have separate fields. Comparisons identify observed changes;
  they do not assert pixel readiness or causal application success. Explicit DOM
  adapters remain useful where no exposed model exists; existing rich-app model
  access remains available. Details: `docs/MAP053.md`.
- **L052-01:** `controlCandidates({includeFormFields:true})` adds form controls to
  its existing optional open-shadow traversal. `semanticControls` remains a main
  document subtree reader. Neither is a complete cross-frame accessibility tree.
- **L052-02:** scene snapshots default to 16 elements per camera matrix independently
  of the object `limit`. Optional `matrixLimit` can reduce this to 1–16; global node /
  string budgets still apply and truncation remains visible. Large graph behavior
  and ordinary array bounds are unchanged.
- **L052-03:** `verifyDownloadArtifact(handle,{guid,path,format?,expectedSha256?,maxBytes?})`
  reconciles the existing download observer with a caller-selected absolute local
  file. It performs local signature/boundary/hash checks, separates matching bytes
  from attribution, and never replays the action or searches Downloads. Unknown
  formats need a format-specific validator. For JSON, `artifact.jsonSyntax`
  reports syntax validation separately. Explicit `format:"json"` accepts any
  JSON value, including scalars. Over 2,000,000 bytes the JSON syntax check
  reports `json_validation_budget_exceeded` and the result is
  `artifact-unverified` even if size and hash match. Local validity does not establish
  provenance, rendering or the server's intended contents. The earlier SVG timeout
  retains unknown cause; it is not retroactively called a product defect.

## Practical acquisition recipes

When useful, inspect a native page-size selector with `semanticOptions`, choose a
supported size through an exact semantic reference and verify the actual records.
Likewise inspect Load more, replies, paging, scroll containers or export routes.
There is no requirement to choose the largest size or scan every mechanism first.
Use readiness predicates / bounded waits suited to the page: immediate zero growth
may precede delayed content. Stop reasons, available totals and service filters
remain explicit, with unknown totals left unknown.

For a discussion graph, select disjoint comment bodies and extract stable comment
IDs, explicit parent IDs, author/time/source links and media references where
available. Do not use whole parent `innerText` if it duplicates nested replies.
`extract` field selectors and `readBatch` allow separate body/link reads. Missing
parents, unloaded replies and ordering ambiguity stay unresolved; DOM order alone
does not prove reply relationships. Preserve accumulated evidence before a virtual
list discards visible rows. This is a recipe using existing primitives, not another
site crawler or a universal social-site parser.

For layered dialogs/editors, inspect the selected visible panel via existing
`routineSnapshot`, `extractTargets` or `diagnoseAction`, then use explicit scope and
the exact reference where possible. An HTML role/dialog position alone does not
establish the active surface. No automatic full-DOM fallback or new driver added.

## Qualification boundaries

New deterministic fixture tests exercise browser behavior; they do not replace
the peer's earlier map/social evidence or establish every site's current support.
Portable implementation is not fresh Linux/macOS qualification. No public posts,
group joins or third-party data changes are part of these tests. No provider-wide
SVG export success, full archive exhaustion or actual billed-token savings claimed.

Validation: the regression run passed 767 tests, failed none and skipped six
platform/opt-in cases (773 total). After final narrow schema/finder alignment,
20 affected tests passed. Four owned-Chrome scenarios passed; the map scenario
passed again after URL/lease guard repair. No fresh all-platform claim.
