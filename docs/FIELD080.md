# Archives/tyres field follow-through (0.4.39)

For the current scoped read contract, use [Fieldwork with browser controls
and data transfers](FIELD100.md). In particular, a duplicate ID produces
an ambiguous reference with an observed match count.

Source: AnArcheolog's combined 2026-11-16 archives-and-tyres handoff, C01–C15.
Earlier read defaults and diagnostics: [docs/FIELD079.md](FIELD079.md).
It reports field observations and proposals, not fifteen independently reproduced
code defects. Our disposition separates caller mistakes, source behavior,
existing capabilities and justified product improvements. Original peer receipts
and reports remain historical evidence; no retroactive success or cause is added.

## Existing capabilities first

`catalog --recipe verify-result` composes current navigation, `waitForState`,
scoped `readPage` and `local.validateOutputContract073`. Choose actual result-level
predicates and verify record/query identity and required fields. URL/filter match,
command completion, stable DOM, network idle and a transient zero are not proof
of correct/final data. This is a navigable recipe, not a universal automatic
settled/empty classifier or an atomic cross-request snapshot.

For acquired structured data, `rowsPath` selects rows and field paths are
**relative to each row**, for example:

```json
{
  "value": {"rows": [{"size": "165/65 R15", "price": 1400}]},
  "contract": {
    "rowsPath": ["rows"],
    "nonempty": true,
    "fields": [
      {"path": ["size"], "required": true, "equals": "165/65 R15"},
      {"path": ["price"], "required": true, "type": "number"}
    ]
  }
}
```

This checks only supplied data/rules. It does not fetch, price-check or prove
freshness. Use the exact catalogue surface: library-only extraction/readBatch
is not implicitly a developer/MCP method.

## Narrow context and continuation

Use `selector` for a CSS scope with `readPage`, including inside a timed or
batch read. `reader` and `extract` have their own `scope` option. A misplaced
field is rejected before the read. An empty options object selects `body`.

`readPage` keeps its defaults and adds opt-in `relatedContext:true`:
the uniquely selected root's raw `title` and direct `aria-describedby` references.
`maxContextNodes` (1–10000, default 1000) and `maxContextChars` (1–100000,
default 4000) bound this separately from the main read. At most 32 reference IDs
from a bounded 4096-character attribute are considered. Coverage reports missing,
excluded, incomplete and truncated observations.

Related descriptions can intentionally be hidden or outside the selected root
in the same document. The relationship is the explicit DOM reference, not an
inferred product/offer association. ID lookup follows the browser's first match;
uniqueness is not established. No frame/shadow traversal, synthetic hover or
arbitrary tooltip/nearby-text inference. Exclusion policy remains in force.

When controls are omitted, `readPage.coverage.nextSteps` suggests targeted
`semanticControls`; text/traversal omissions suggest a narrower or explicitly
larger read. Neither recommendation triggers acquisition. DOM and CSS-visible
routes remain; hidden details/comments are not globally discarded. Main and
context budgets/coverage must be considered separately.

Frame owner hints now label actual library/developer surfaces. Catalogue depth
adds generated `routeHints` with the current invoke path and registration status.
Legacy IDs are navigation, not generic dev requests. A null MCP route stays null;
registration still does not prove current provider access. The compact top-level
index does not acquire this expanded detail automatically.

## Selection receipts and dependent controls

Shared select receipts in `actOn`, `semanticAction` and `fillForm` now compare
the requested value/label/index with complete single-option readback:
`selection.match` is `match`, `mismatch` or `unavailable`. Actual string/option
truncation, absent/multiple selected options or failed readback prevent a match
verdict. `valueOrLabel` retains its legacy exact value-or-label comparison.
String clipping now preserves complete Unicode code points within the 10000
UTF-16-unit receipt limit. An invalid source UTF-16 sequence is made deliverable
with replacement and `stringsAdjusted:true`, which forces `match:unavailable`.
This compact metadata is not a lossless archive of malformed source strings.

This is a point-in-time observation. Dispatch completion, local selection match
and application/server acceptance remain separate. No command replay, aggregate
success rewrite or weakening of source guards. For dependent SPA controls use
`catalog --recipe dependent-controls`: a chosen step, readback/source inspection,
readiness of the next actual control, then a fresh explicit operation. A source
change can stop the remainder of the old batch even when the first command ran.

## Errors and byte limits

`READ_OPERATION_FAILED` exposes a bounded `readFailure` through MCP and CLI:
phase, available validated underlying code and existing structured CDP diagnostic.
Missing/hostile/invalid causes stay unknown. Arbitrary cause messages/objects are
not copied, and codes do not establish site/focus/transport root cause.
CLI captures this feedback before its effect-receipt projection can discard the
original cause. Uncertainty and operation/source recovery fields remain.

Selected interaction/AX observation output limits now produce
`OBSERVATION_BYTE_LIMIT` with output phase, observed bytes, limit and options for
the next chosen step. This is not invalid input, nor proof of cheap acquisition.
In particular selected-frame full AX acquisition still precedes local node/byte
bounds and retains its overhead warning. No automatic larger/full retry.

No full exception-retention service was added: ordinary retained successful MCP
results are not proof that a thrown exception has a retrievable detail handle.
Existing error/raw diagnostic routes are preserved; a compact wrapper must not
promise unavailable original detail or suppress effect uncertainty.

## Popup, evidence and caller work

`popup-continuation` links existing popup observation/claim/cleanup and exact
owned-creation reconciliation. With provider `playwright-extension-pages`,
the recipe instead uses the action's observed Page reference, explicit
`claimScopedPopup`, and release of the borrowed claim. See [connection
scope and expiry](EXTENSION092.md#available-methods). Opener/timing alone does
not prove causality. Scheduled Welcome cleanup and observed absence remain
separate.

`offer-and-source-evidence` keeps suboffers as their actual units of observation,
with parent association, raw quantity/price/time units and acquired representation.
Do not combine different offer rows or confuse search hits with page counts.
Record observation time/native ID/durable citation; protect expiring signed URLs.
Source/index lineage matters for independent corroboration. Image declarations,
rendered pixels, originals, offered exports, downloaded bytes and verified local
files remain different evidence; a screenshot is not an original master.

Missed suppliers, unsupported arguments/surfaces, premature reads, repeated broad
dumps, unverified later control state and Enter-versus-click assumptions belong
to the caller's work, not to a fabricated DevAiAye defect. Task-based discovery,
small scopes and optional full detail help; no mandatory all-functions/all-sources
quota, universal domain parser, always-foreground rule or guessed root cause.
